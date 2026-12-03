import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ requireStaff:vi.fn(), from:vi.fn(), write:vi.fn(), mode:'alongside', revisionFilter:vi.fn() }));
vi.mock('@tanstack/react-start', () => ({
 createServerOnlyFn: (fn: unknown) => fn,
 createServerFn: () => {
  let validate = (data: unknown): unknown => data;
  const builder = { inputValidator: (fn: (data: unknown) => unknown) => { validate=fn; return builder; }, handler: (fn: (args: { data: unknown }) => unknown) => (args: { data?: unknown } = {}) => fn({ data:validate(args.data) }) };
  return builder;
 }
}));
vi.mock('@/lib/staff.server', () => ({ requireStaff:mocks.requireStaff }));
vi.mock('@/lib/venue.server', () => ({ venueAdmin: async () => ({ from:mocks.from }), currentVenueId: async () => '00000000-0000-0000-0000-000000000001' }));
import { saveCashColor, saveCashTab } from '@/lib/cash-bank.functions';
describe('Accesso Cassa Banco', () => {
 beforeEach(() => {
  vi.clearAllMocks(); mocks.mode='alongside'; mocks.requireStaff.mockResolvedValue(undefined);
  mocks.from.mockImplementation((table:string) => {
   if(table==='license') return { select: () => ({ single: async () => ({ data:{ cash_mode:mocks.mode, status:'active', expires_at:null },error:null }) }) };
   if(table==='menu_products') return { update:mocks.write, select: () => ({ eq: () => ({ in: async () => ({ data:[{ id:'p',name:'Panino',price:7,sold_out:false }],error:null }) }) }) };
   if(table==='cash_tabs') return { update: () => ({ eq: (key:string,value:unknown) => {
    mocks.revisionFilter(key,value);
    return { eq:(key2:string,value2:unknown) => { mocks.revisionFilter(key2,value2); return { is: () => ({ select: () => ({ maybeSingle: async () => ({ data:null,error:null }) }) }) }; } };
   } }) };
   throw new Error('Unexpected table');
  });
 });
 it('un dispositivo senza sessione personale non può modificare colori', async () => {
  mocks.requireStaff.mockRejectedValue(new Error('Inserisci il PIN del personale'));
  await expect(saveCashColor({ data:{ productId:'p',color:'#112233' } })).rejects.toThrow('PIN');
  expect(mocks.from).not.toHaveBeenCalled();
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
});
