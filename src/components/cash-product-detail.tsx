import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Minus, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashTextField } from '@/components/cash-text-field';
import { euro, ingredientOff, type Ingredient, type Product } from '@/lib/menu';
import { basePrice, canAddExtra, groupsValid, isCombo, menuName, removableOf, type ChoiceGroup } from '@/lib/options';
import { customizeCashLine, type CashLine } from '@/lib/cash-bank';

export function CashProductDetail({product,allProducts,line,ingredients,initialAsMenu=false,onClose,onConfirm}:{product:Product;allProducts:Product[];line:CashLine | null;ingredients:Ingredient[];initialAsMenu?:boolean;onClose:()=>void;onConfirm:(line:CashLine)=>void}) {
 const hasCombo = isCombo(product);
 const hasMenuPrice = hasCombo && product.combo_price !== null;
 const [asMenu, setAsMenu] = useState(line?.asMenu ?? (hasCombo && (initialAsMenu || !hasMenuPrice)));
 const menuOn = hasCombo && (!hasMenuPrice || asMenu);
 const alts = menuOn ? [product, ...product.combo_alts.map(id => allProducts.find(p => p.id === id)).filter((p): p is Product => Boolean(p && !p.sold_out))] : [product];
 const [dishId, setDishId] = useState(line?.dishId && alts.some(a => a.id === line.dishId) ? line.dishId : product.id);
 const dish = alts.find(a => a.id === dishId) ?? product;
 const [qty,setQty] = useState(line?.qty ?? 1);
 const [extras,setExtras] = useState(line?.extras ?? []);
 const [removed,setRemoved] = useState(line?.removed ?? []);
 const [picks,setPicks] = useState<Record<string,string[]>>(line?.picks ?? {});
 const [note,setNote] = useState(line?.note ?? '');
 const [ingSearch, setIngSearch] = useState('');
 const [showArchive, setShowArchive] = useState(() => (line?.extras ?? []).some(n => !product.extras.some(e => e.name === n) && !product.combo_extras.some(e => e.name === n)));
 const [error,setError] = useState('');
 const toggle = (values:string[],name:string) => values.includes(name) ? values.filter(n=>n!==name) : [...values,name];
 const pickDish = (nextId: string) => {
  const own = new Set(dish.choice_groups.map(g => g.name));
  const keep = new Set((menuOn ? product.combo_groups : []).map(g => g.name));
  setDishId(nextId); setRemoved([]); setExtras([]);
  setPicks(cur => Object.fromEntries(Object.entries(cur).filter(([k]) => !own.has(k) && (keep.has(k) || [...keep].some(g => k.startsWith(`${g} › `))))));
 };
 const comboIncluded = menuOn ? product.combo_items.map(id => allProducts.find(p => p.id === id)).filter((p): p is Product => Boolean(p)) : [];
 const dishExtras = dish.extras.filter(o => !ingredientOff(o.name, ingredients));
 const comboExtras = menuOn ? product.combo_extras.filter(e => !dishExtras.some(x => x.name === e.name) && !ingredientOff(e.name, ingredients)) : [];
 const directExtras = [...dishExtras, ...comboExtras];
 const archiveExtras = ingredients.filter(i => i.available && !directExtras.some(e => e.name === i.name));
 const filteredArchive = ingSearch.trim() ? archiveExtras.filter(i => i.name.toLocaleLowerCase('it').includes(ingSearch.trim().toLocaleLowerCase('it'))) : archiveExtras;
 const allExtraOptions = [...directExtras, ...archiveExtras.map(i => ({ name: i.name, price: i.price }))];
 const cleanGroups = (gs: ChoiceGroup[]) => gs.map(g => ({ ...g, options: g.options.filter(o => !ingredientOff(o.name, ingredients) && !allProducts.some(x => x.name === o.name && x.sold_out)) })).filter(g => g.options.length || g.min > 0);
 const dishGroups = cleanGroups(dish.choice_groups);
 const menuGroups = menuOn ? cleanGroups(product.combo_groups) : [];
 const subGroups = (g: ChoiceGroup) => (picks[g.name] ?? []).flatMap(o => { const x = allProducts.find(y => y.name === o); return x ? cleanGroups(x.choice_groups).map(sg => ({ ...sg, name: `${g.name} › ${sg.name}` })) : []; });
 const groups = [...dishGroups, ...menuGroups.flatMap(g => [g, ...subGroups(g)])];
 const choicesValid = groupsValid(groups, picks);
 const base = basePrice(product.price, product.combo_price, hasMenuPrice && menuOn);
 const cents = Math.round(base * 100)
  + allExtraOptions.filter(o => extras.includes(o.name)).reduce((n, o) => n + Math.round(o.price * 100), 0)
  + groups.reduce((n, g) => n + g.options.filter(o => (picks[g.name] ?? []).includes(o.name)).reduce((s, o) => s + Math.round(o.price * 100), 0), 0);
 const title = menuOn ? menuName(dish.name, product.combo_name) : product.name;
 const draft: CashLine = { id: line?.id ?? '', productId: product.id, ...(menuOn ? { asMenu: true } : {}), ...(menuOn && dish.id !== product.id ? { dishId: dish.id } : {}), name: title, price: cents / 100, qty, note, extras, removed, picks };
 return <Dialog.Root open onOpenChange={open=>{if(!open) onClose();}}><Dialog.Portal>
  <Dialog.Overlay className="cash-detail-overlay"/>
  <Dialog.Content className={`cash-bank cash-detail${product.category_id.startsWith('deliveroo:') ? ' cash-deliveroo' : product.category_id.startsWith('justeat:') ? ' cash-justeat' : ''}`}>
   <header className="cash-detail-heading"><div className="min-w-0"><Dialog.Title className="text-2xl font-bold">{menuOn ? `🍱 ${title}` : title}</Dialog.Title><Dialog.Description className="mt-2 text-sm text-muted-foreground">{dish.ingredients.join(', ') || dish.description || 'Dettaglio prodotto'}</Dialog.Description></div><Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Chiudi dettaglio" className="cash-icon"><X/></Button></Dialog.Close></header>
   <div className="cash-detail-body">
    {hasMenuPrice && <div className="flex flex-wrap gap-2">
     <Button variant={!asMenu ? 'default' : 'outline'} onClick={() => setAsMenu(false)}>Singolo · {euro(product.price)}</Button>
     <Button variant={asMenu ? 'default' : 'outline'} onClick={() => setAsMenu(true)}>🍱 Menù · {euro(product.combo_price ?? product.price)}</Button>
    </div>}
    {dish.image && <img src={dish.image} alt={dish.name} className="cash-detail-image"/>}
    {menuOn && alts.length > 1 && <section><h3 className="mb-3 text-lg font-bold">Scegli il piatto</h3><div className="cash-detail-options">{alts.map(alt => <Button key={alt.id} variant={dish.id === alt.id ? 'default' : 'outline'} aria-pressed={dish.id === alt.id} onClick={() => pickDish(alt.id)}>{dish.id === alt.id && <Check size={18}/>}<span>{alt.name}</span></Button>)}</div></section>}
    {comboIncluded.length > 0 && <section><h3 className="mb-2 text-lg font-bold">Incluso nel menù</h3><p className="text-sm text-muted-foreground">{comboIncluded.map(c => c.name).join(' · ')}</p></section>}
    {removableOf(dish).length>0 && <section><h3 className="mb-3 text-lg font-bold">Ingredienti</h3><div className="cash-detail-options">{removableOf(dish).map(name=><Button key={name} variant="outline" className="cash-ingredient" aria-pressed={removed.includes(name)} onClick={()=>setRemoved(toggle(removed,name))}>{removed.includes(name) ? <Minus size={18}/> : <Check size={18}/>}<span>{removed.includes(name) ? `Senza ${name}` : name}</span></Button>)}</div></section>}
    {groups.map(group=><section key={group.name}><h3 className="mb-3 text-lg font-bold">{group.name}{group.min>0 && <span className="ml-2 text-sm text-muted-foreground">Obbligatoria</span>}</h3><div className="cash-detail-options">{group.options.map(option=>{const selected=picks[group.name] ?? [];const active=selected.includes(option.name);return <Button key={option.name} variant={active?'default':'outline'} aria-pressed={active} disabled={!active && selected.length>=group.max && group.max!==1} onClick={()=>setPicks({...picks,[group.name]:group.max===1 ? active?[]:[option.name] : toggle(selected,option.name)})}>{active && <Check size={18}/>}<span>{option.name}</span>{option.price>0 && <span>+{euro(option.price)}</span>}</Button>;})}</div></section>)}
    {directExtras.length>0 && <section><h3 className="mb-3 text-lg font-bold">Aggiunte</h3><div className="cash-detail-options">{directExtras.map(option=><Button key={option.name} variant={extras.includes(option.name)?'default':'outline'} aria-pressed={extras.includes(option.name)} disabled={!extras.includes(option.name) && !canAddExtra(dish.max_extras,extras.length)} onClick={()=>setExtras(toggle(extras,option.name))}>{extras.includes(option.name)?<Check size={18}/>:<Plus size={18}/>}<span>{option.name}</span>{option.price>0 && <span>+{euro(option.price)}</span>}</Button>)}</div></section>}
    {archiveExtras.length>0 && <section>
     <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-bold">Aggiungi ingredienti</h3>
      {!showArchive && <Button variant="outline" onClick={() => setShowArchive(true)}><Plus size={16}/>Apri archivio ({archiveExtras.length})</Button>}
     </div>
     {showArchive && <>
      <label className="cash-search mb-3 w-full max-w-full"><Search size={16}/><input aria-label="Cerca ingrediente" placeholder="Cerca ingrediente…" value={ingSearch} onChange={e => setIngSearch(e.target.value)}/></label>
      <div className="cash-detail-options">{filteredArchive.map(item => {
       const active = extras.includes(item.name);
       return <Button key={item.id} variant={active ? 'default' : 'outline'} aria-pressed={active} disabled={!active && !canAddExtra(dish.max_extras, extras.length)} onClick={() => setExtras(toggle(extras, item.name))}>
        {active ? <Check size={18}/> : <Plus size={18}/>}<span>{item.name}</span>{item.price > 0 && <span>+{euro(item.price)}</span>}
       </Button>;
      })}</div>
     </>}
    </section>}
    <div className="grid gap-2 font-bold">Nota<CashTextField label="Nota del prodotto" title="Nota del prodotto" placeholder="Facoltativa" maxLength={300} value={note} onChange={setNote}/></div>
   </div>
   <footer className="cash-detail-footer"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="font-bold">Quantità</span><Button variant="outline" size="icon" className="cash-icon" aria-label="Riduci quantità" disabled={qty<=1} onClick={()=>setQty(qty-1)}><Minus/></Button><input aria-label="Quantità prodotto" className="cash-detail-qty" type="number" min={1} max={99} value={qty} onChange={e=>{const value=Number(e.target.value);if(Number.isInteger(value)&&value>=1&&value<=99)setQty(value);}}/><Button variant="outline" size="icon" className="cash-icon" aria-label="Aumenta quantità" disabled={qty>=99} onClick={()=>setQty(qty+1)}><Plus/></Button></div><strong className="text-2xl">{euro(cents*qty/100)}</strong></div>{error && <p role="alert" className="text-destructive">{error}</p>}<Button className="cash-save" disabled={!choicesValid} onClick={()=>{try{const priced=customizeCashLine(draft,product,ingredients.filter(i=>!i.available).map(i=>i.name.toLowerCase()),allProducts,ingredients);onConfirm({...priced,id:line?.id ?? crypto.randomUUID()});}catch(e){setError(e instanceof Error?e.message:'Controlla le scelte');}}}>{line?'Salva modifiche':`Aggiungi al conto · ${qty}`}</Button></footer>
  </Dialog.Content>
 </Dialog.Portal></Dialog.Root>;
}