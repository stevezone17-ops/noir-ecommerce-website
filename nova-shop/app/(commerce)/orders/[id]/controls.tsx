'use client';
import {resume} from '../../checkout/actions';
import {useEffect} from 'react';
import {usePayment} from '../../checkout/widget';
export default function Controls({id,canResume,testMode,settled,cancelled}:{id:string;canResume:boolean;testMode:boolean;settled:boolean;cancelled:boolean}) {
  const payment = usePayment();
  useEffect(()=>{
    if (!settled && !cancelled) return;
    const storage = 'noir-bag-'+id;
    try {
      const snapshot = JSON.parse(sessionStorage.getItem(storage) || 'null');
      if (!snapshot) return;
      if (settled && JSON.stringify(snapshot.cart) === JSON.stringify(JSON.parse(localStorage.getItem('noir-cart') || '{}')))
        localStorage.removeItem('noir-cart');
      localStorage.removeItem(snapshot.storageKey); sessionStorage.removeItem(storage);
    } catch {}
  },[id,settled,cancelled]);
  if (!canResume) return null;
  return <>{payment.script}<button disabled={payment.busy} onClick={()=>payment.pay(()=>resume(id))}>{testMode?'Resume test payment':'Resume payment'}</button><p role="status">{payment.message}</p></>;
}
