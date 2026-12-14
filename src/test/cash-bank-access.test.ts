import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ trusted:vi.fn(), sessionUpdate:vi.fn(), slide:true, licenseUpdate:vi.fn(), requireStaff:vi.fn(), from:vi.fn(), rpc:vi.fn(), write:vi.fn(), mode:'alongside', revisionFilter:vi.fn() }));
vi.mock('@tanstack/react-start', () => ({
 createServerOnlyFn: (fn: unknown) => fn,
 createServerFn: () => {
  let validate = (data: unknown): unknown => data;
  const builder = { inputValidator: (fn: (data: unknown) => unknown) => { validate=fn; return builder; }, handler: (fn: (args: { data: unknown }) => unknown) => (args: { data?: unknown } = {}) => fn({ data:validate(args.data) }) };
  return builder;
 }
}));
vi.mock('@tanstack/react-start/server', () => ({ useSession: async () => ({ data:{}, update:mocks.sessionUpdate }) }));
vi.mock('@/lib/staff.server', () => ({ trustedCashDeviceVersion:mocks.trusted, staffSessionConfig:() => ({ password:'x', name:'s' }), requireStaff:mocks.requireStaff, requireCashAccess:mocks.requireStaff, requireManager:mocks.requireStaff }));
vi.mock('@/lib/venue.server', () => ({ venueAdmin: async () => ({ from:mocks.from, rpc:mocks.rpc }), currentVenueId: async () => '00000000-0000-0000-0000-000000000001' }));
vi.mock('@/lib/usage-metrics.server', () => ({ bumpVenueUsage: vi.fn(async () => {}) }));
import { payCashTab, saveCashColor, saveCashTab, unlockCashSlide } from '@/lib/cash-bank.functions';
import { deliveryData } from '@/lib/deliveroo.functions';
describe('Accesso Cassa', () => {
 beforeEach(() => {
  vi.clearAllMocks(); mocks.mode='alongside'; mocks.slide=true; mocks.trusted.mockResolvedValue(null); mocks.requireStaff.mockResolvedValue(undefined);
  mocks.from.mockImplementation((table:string) => {
   if(table==='license') return { update:mocks.licenseUpdate, select: () => ({ single: async () => ({ data:{ cash_mode:mocks.mode, status:'active', expires_at:null, cash_slide_unlock:mocks.slide },error:null }) }) };
   if(table==='menu_products') return { update:mocks.write, select: () => ({ eq: () => ({ limit: async () => ({ data:[{ id:'p',name:'Panino',price:7,sold_out:false }],error:null }) }) }) };
   if(table==='menu_categories') return { select:()=>({limit:async()=>({data:[],error:null})}) };
   if(table==='menu_ingredients') return { select:()=>({limit:async()=>({data:[],error:null})}) };
   if(table==='cash_delivery_products') return { select:()=>({order:()=>({limit:async()=>({data:[],error:null})})}) };
   if(table==='cash_tabs') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id:'00000000-0000-0000-0000-000000000099',customer_number:3,order_id:null,source:'banco',items:[],kitchen_sent_at:null,kitchen_order_number:null,dine_option:'qui' },error:null }) }) }), update: () => ({ eq: (key:string,value:unknown) => {
    mocks.revisionFilter(key,value);
    return { eq:(key2:string,value2:unknown) => { mocks.revisionFilter(key2,value2); return { is: () => ({ select: () => ({ maybeSingle: async () => ({ data:null,error:null }) }) }) }; } };
   } }) };
   if(table==='cash_payments') return { select: () => ({ eq: async () => ({ data:[],error:null }) }) };
   throw new Error('Unexpected table');
  });
 });
 it('un dispositivo senza sessione personale non può modificare colori', async () => {
  mocks.requireStaff.mockRejectedValue(new Error('Inserisci il PIN del personale'));
  await expect(saveCashColor({ data:{ productId:'p',color:'#112233' } })).rejects.toThrow('PIN');
  expect(mocks.from).not.toHaveBeenCalled();
 });
 it('lo scorrimento non apre la Cassa da un dispositivo che non ha mai inserito il PIN', async () => {
  const res = await unlockCashSlide({ data:{ secure:true, partitioned:false } });
  expect(res.ok).toBe(false);
  expect(mocks.sessionUpdate).not.toHaveBeenCalled();
  expect(mocks.licenseUpdate).not.toHaveBeenCalled();
 });
 it('lo scorrimento apre la Cassa senza PIN su un dispositivo riconosciuto', async () => {
  mocks.trusted.mockResolvedValue('v7');
  const res = await unlockCashSlide({ data:{ secure:true, partitioned:false } });
  expect(res.ok).toBe(true);
  expect(mocks.sessionUpdate).toHaveBeenCalledWith({ unlocked:true, cashOnly:false, version:'v7' });
  expect(mocks.licenseUpdate).toHaveBeenCalledWith({ cash_is_open:true });
 });
 it('con «Richiedi PIN» attivo lo scorrimento resta spento anche sui dispositivi riconosciuti', async () => {
  mocks.slide=false; mocks.trusted.mockResolvedValue('v7');
  const res = await unlockCashSlide({ data:{ secure:true, partitioned:false } });
  expect(res.ok).toBe(false);
  expect(mocks.licenseUpdate).not.toHaveBeenCalled();
 });
 it('senza PIN non legge il listino Deliveroo privato', async () => {
  mocks.requireStaff.mockRejectedValue(new Error('Inserisci il PIN del personale'));
  await expect(deliveryData()).rejects.toThrow('PIN');
  expect(mocks.from).not.toHaveBeenCalled();
 });
 it('myPOS senza dichiarazione esplicita non registra alcun incasso', async () => {
  expect(() => payCashTab({data:{id:'00000000-0000-0000-0000-000000000099',revision:1,method:'mypos',lineIds:['one']}})).toThrow('slide');
  expect(mocks.rpc).not.toHaveBeenCalled();
 });
 it('myPOS confermato registra il metodo distinto e non avvia SumUp', async () => {
  mocks.rpc.mockResolvedValue({data:{amount:13,method:'mypos',revision:2,paymentId:'pay',createdAt:'2026-12-11T10:00:00Z',remaining:4,lines:[]},error:null});
  const result = await payCashTab({data:{id:'00000000-0000-0000-0000-000000000099',revision:1,method:'mypos',myposConfirmed:true,lineIds:['one']}});
  expect(mocks.rpc).toHaveBeenCalledWith('record_cash_payment_v2',expect.objectContaining({p_method:'mypos'}));
  expect(result.method).toBe('mypos'); expect(result.amount).toBe(13);
 });
 it('registra il metodo Deliveroo senza convertirlo in contanti', async () => {
  mocks.rpc.mockResolvedValue({ data:{amount:13,method:'deliveroo',revision:2,paymentId:'pay',createdAt:'2026-12-03T13:00:00Z',remaining:0,lines:[]},error:null });
  const result = await payCashTab({data:{id:'00000000-0000-0000-0000-000000000099',revision:1,method:'deliveroo',lineIds:['one']}});
  expect(mocks.rpc).toHaveBeenCalledWith('record_cash_payment_v2',expect.objectContaining({p_method:'deliveroo',p_revision:1,p_selections:[{id:'one',qty:99,free:false}]}));
  expect(result.method).toBe('deliveroo');
  expect(result.amount).toBe(13);
 });
 it('la licenza spenta blocca le modifiche anche con PIN valido', async () => {
  mocks.mode='off';
  await expect(saveCashColor({ data:{ productId:'p',color:'#112233' } })).rejects.toThrow('non abilitata');
  expect(mocks.write).not.toHaveBeenCalled();
 });
 it('non sovrascrive un conto modificato da un altro dispositivo', async () => {
  await expect(saveCashTab({ data:{ id:'00000000-0000-0000-0000-000000000099',revision:3,label:'Banco',dineOption:'qui',items:[{ id:'line',productId:'p',name:'Panino',price:7,qty:1,note:'' }] } })).rejects.toThrow('modificato altrove');
  expect(mocks.revisionFilter).toHaveBeenCalledWith('revision',3);
 });
 it('conserva quattro persone e il nome Mario quando salva un conto',async()=>{
  const from=mocks.from.getMockImplementation();
  mocks.from.mockImplementation((table:string)=>table==='cash_tabs'?{...from?.(table),update:(row:unknown)=>{mocks.write(row);return {eq:()=>({eq:()=>({is:()=>({select:()=>({maybeSingle:async()=>({data:{id:'00000000-0000-0000-0000-000000000099',label:'Mario',customer_number:3},error:null})})})})})};}}:from?.(table));
  const saved=await saveCashTab({data:{id:'00000000-0000-0000-0000-000000000099',revision:1,label:'Mario',people:4,dineOption:'qui',items:[{id:'line',productId:'p',name:'Panino',price:7,qty:1,note:''}]}});
  expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({people:4,label:'Mario'}));
  expect(saved.customerNumber).toBe(3);
 });
 it('accetta nome e persone entrambi assenti al primo salvataggio',async()=>{
  const from=mocks.from.getMockImplementation();
  mocks.from.mockImplementation((table:string)=>table==='cash_tabs'?{insert:(row:unknown)=>{mocks.write(row);return {select:()=>({single:async()=>({data:{id:'00000000-0000-0000-0000-000000000099',label:'Cliente 4',customer_number:4},error:null})})};}}:from?.(table));
  const saved=await saveCashTab({data:{id:'00000000-0000-0000-0000-000000000099',revision:0,label:'',people:null,dineOption:'qui',items:[{id:'line',productId:'p',name:'Panino',price:7,qty:1,note:''}]}});
  expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({people:null,label:''}));
  expect(saved.label).toBe('Cliente 4');
 });
 it('la Cassa rifiuta una riga senza la scelta obbligatoria della categoria', async () => {
  const base=mocks.from.getMockImplementation();
  mocks.from.mockImplementation((table:string)=> {
   if(table==='menu_products') return {select:()=>({eq:()=>({limit:async()=>({data:[{id:'p',category_id:'hotdog',name:'Panino',price:7,sold_out:false,choice_groups:[]}],error:null})})})};
   if(table==='menu_categories') return {select:()=>({limit:async()=>({data:[{id:'hotdog',name:'Hot dog',choice_groups:[{name:'Wurstel',min:1,max:1,options:[{name:'Suino',price:0}]}]}],error:null})})};
   return base?.(table);
  });
  await expect(saveCashTab({data:{id:'00000000-0000-0000-0000-000000000099',revision:0,label:'',dineOption:'qui',items:[{id:'line',productId:'p',name:'Panino',price:7,qty:1,note:''}]}})).rejects.toThrow('Completa le scelte');
  expect(mocks.write).not.toHaveBeenCalled();
 });
 it('la Cassa salva il prezzo ricalcolato con la scelta condivisa', async () => {
  const base=mocks.from.getMockImplementation();
  mocks.from.mockImplementation((table:string)=> {
   if(table==='menu_products') return {select:()=>({eq:()=>({limit:async()=>({data:[{id:'p',category_id:'hotdog',name:'Panino',price:7,sold_out:false,choice_groups:[]}],error:null})})})};
   if(table==='menu_categories') return {select:()=>({limit:async()=>({data:[{id:'hotdog',name:'Hot dog',choice_groups:[{name:'Wurstel',min:1,max:1,options:[{name:'Suino',price:1}]}]}],error:null})})};
   if(table==='cash_tabs') return {insert:(row:unknown)=>{mocks.write(row); return {select:()=>({single:async()=>({data:{id:'00000000-0000-0000-0000-000000000099',label:'Cliente 1',customer_number:1},error:null})})};}};
   return base?.(table);
  });
  await saveCashTab({data:{id:'00000000-0000-0000-0000-000000000099',revision:0,label:'',dineOption:'qui',items:[{id:'line',productId:'p',name:'Panino',price:0.01,qty:1,note:'',picks:{Wurstel:['Suino']}}]}});
  expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({total:8,items:[expect.objectContaining({price:8,picks:{Wurstel:['Suino']}})]}));
 });

});
