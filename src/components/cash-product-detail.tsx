import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Minus, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { euro, ingredientOff, type Ingredient, type Product } from '@/lib/menu';
import { canAddExtra, groupsValid, removableOf } from '@/lib/options';
import { customizeCashLine, type CashLine } from '@/lib/cash-bank';

export function CashProductDetail({product,line,ingredients,onClose,onConfirm}:{product:Product;line:CashLine | null;ingredients:Ingredient[];onClose:()=>void;onConfirm:(line:CashLine)=>void}) {
 const [qty,setQty] = useState(line?.qty ?? 1);
 const [extras,setExtras] = useState(line?.extras ?? []);
 const [removed,setRemoved] = useState(line?.removed ?? []);
 const [picks,setPicks] = useState<Record<string,string[]>>(line?.picks ?? {});
 const [note,setNote] = useState(line?.note ?? '');
 const [error,setError] = useState('');
 const toggle = (values:string[],name:string) => values.includes(name) ? values.filter(n=>n!==name) : [...values,name];
 const draft:CashLine = {id:line?.id ?? '',productId:product.id,name:product.name,price:product.price,qty,note,extras,removed,picks};
 const choicesValid = groupsValid(product.choice_groups,picks);
 const cents = Math.round(product.price*100)+product.extras.filter(o=>extras.includes(o.name)).reduce((n,o)=>n+Math.round(o.price*100),0)+product.choice_groups.reduce((n,g)=>n+g.options.filter(o=>(picks[g.name] ?? []).includes(o.name)).reduce((s,o)=>s+Math.round(o.price*100),0),0);
 return <Dialog.Root open onOpenChange={open=>{if(!open) onClose();}}><Dialog.Portal>
  <Dialog.Overlay className="cash-detail-overlay"/>
  <Dialog.Content className="cash-bank cash-detail">
   <header className="cash-detail-heading"><div className="min-w-0"><Dialog.Title className="text-2xl font-bold">{product.name}</Dialog.Title><Dialog.Description className="mt-2 text-sm text-muted-foreground">{product.ingredients.join(', ') || product.description || 'Dettaglio prodotto'}</Dialog.Description></div><Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Chiudi dettaglio" className="cash-icon"><X/></Button></Dialog.Close></header>
   <div className="cash-detail-body">
    {product.image && <img src={product.image} alt={product.name} className="cash-detail-image"/>}
    {removableOf(product).length>0 && <section><h3 className="mb-3 text-lg font-bold">Ingredienti</h3><div className="cash-detail-options">{removableOf(product).map(name=><Button key={name} variant="outline" className="cash-ingredient" aria-pressed={removed.includes(name)} onClick={()=>setRemoved(toggle(removed,name))}>{removed.includes(name) ? <Minus size={18}/> : <Check size={18}/>}<span>{removed.includes(name) ? `Senza ${name}` : name}</span></Button>)}</div></section>}
    {product.choice_groups.map(group=><section key={group.name}><h3 className="mb-3 text-lg font-bold">{group.name}{group.min>0 && <span className="ml-2 text-sm text-muted-foreground">Obbligatoria</span>}</h3><div className="cash-detail-options">{group.options.filter(o=>!ingredientOff(o.name,ingredients)).map(option=>{const selected=picks[group.name] ?? [];const active=selected.includes(option.name);return <Button key={option.name} variant={active?'default':'outline'} aria-pressed={active} disabled={!active && selected.length>=group.max && group.max!==1} onClick={()=>setPicks({...picks,[group.name]:group.max===1 ? active?[]:[option.name] : toggle(selected,option.name)})}>{active && <Check size={18}/>}<span>{option.name}</span>{option.price>0 && <span>+{euro(option.price)}</span>}</Button>;})}</div></section>)}
    {product.extras.length>0 && <section><h3 className="mb-3 text-lg font-bold">Aggiunte</h3><div className="cash-detail-options">{product.extras.filter(o=>!ingredientOff(o.name,ingredients)).map(option=><Button key={option.name} variant={extras.includes(option.name)?'default':'outline'} aria-pressed={extras.includes(option.name)} disabled={!extras.includes(option.name) && !canAddExtra(product.max_extras,extras.length)} onClick={()=>setExtras(toggle(extras,option.name))}>{extras.includes(option.name)?<Check size={18}/>:<Plus size={18}/>}<span>{option.name}</span><span>+{euro(option.price)}</span></Button>)}</div></section>}
    <label className="grid gap-2 font-bold">Nota<input className="cash-detail-input" aria-label="Nota del prodotto" placeholder="Facoltativa" maxLength={300} value={note} onChange={e=>setNote(e.target.value)}/></label>
   </div>
   <footer className="cash-detail-footer"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="font-bold">Quantità</span><Button variant="outline" size="icon" className="cash-icon" aria-label="Riduci quantità" disabled={qty<=1} onClick={()=>setQty(qty-1)}><Minus/></Button><input aria-label="Quantità prodotto" className="cash-detail-qty" type="number" min={1} max={99} value={qty} onChange={e=>{const value=Number(e.target.value);if(Number.isInteger(value)&&value>=1&&value<=99)setQty(value);}}/><Button variant="outline" size="icon" className="cash-icon" aria-label="Aumenta quantità" disabled={qty>=99} onClick={()=>setQty(qty+1)}><Plus/></Button></div><strong className="text-2xl">{euro(cents*qty/100)}</strong></div>{error && <p role="alert" className="text-destructive">{error}</p>}<Button className="cash-save" disabled={!choicesValid} onClick={()=>{try{const priced=customizeCashLine(draft,product,ingredients.filter(i=>!i.available).map(i=>i.name.toLowerCase()));onConfirm({...priced,id:line?.id ?? crypto.randomUUID()});}catch(e){setError(e instanceof Error?e.message:'Controlla le scelte');}}}>{line?'Salva modifiche':`Aggiungi al conto · ${qty}`}</Button></footer>
  </Dialog.Content>
 </Dialog.Portal></Dialog.Root>;
}