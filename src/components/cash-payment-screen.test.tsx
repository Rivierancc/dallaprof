import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CashPaymentScreen } from './cash-payment-screen';
afterEach(cleanup);
function setup() {
  const submit = vi.fn(async () => {}), solo = vi.fn();
  render(<CashPaymentScreen reference="Cliente prova" channel="shop" people={null} lines={[{id:'one',productId:'p',name:'Articolo',price:12,qty:1,note:''}]} paidPartial={0} initialDiscountType="none" initialDiscountValue={0} initialFee={0} busy={false} message="" soloReady onLaunchSolo={solo} onBack={() => {}} onSubmit={submit}/>);
  fireEvent.click(screen.getByRole('button',{name:'myPOS BCC'}));
  fireEvent.click(screen.getByRole('button',{name:/Conferma transazione myPOS/}));
  return {submit,solo};
}
describe('myPOS confermato con slide', () => {
  it('selezione, tocco e slide incompleto non incassano né avviano SumUp', () => {
    const {submit,solo} = setup();
    const slider = screen.getByRole('slider');
    fireEvent.click(slider);
    for(let i=0;i<5;i++) fireEvent.keyDown(slider,{key:'ArrowRight'});
    fireEvent.keyDown(slider,{key:'Enter'});
    expect(submit).not.toHaveBeenCalled(); expect(solo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Annulla',exact:true}));
    expect(screen.queryByRole('dialog')).toBeNull(); expect(submit).not.toHaveBeenCalled();
  });
  it('slide completo conferma una volta il pagamento esatto senza SumUp', async () => {
    const {submit,solo} = setup(); const slider=screen.getByRole('slider');
    for(let i=0;i<10;i++) fireEvent.keyDown(slider,{key:'ArrowRight'});
    expect(submit).not.toHaveBeenCalled();
    fireEvent.keyDown(slider,{key:'Enter'}); fireEvent.keyDown(slider,{key:'Enter'});
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({method:'mypos',myposConfirmed:true,selections:[{id:'one',qty:1,free:false}]}));
    expect(solo).not.toHaveBeenCalled();
  });
});
