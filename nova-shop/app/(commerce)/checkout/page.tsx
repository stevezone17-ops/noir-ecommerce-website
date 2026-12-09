import {catalog} from '../../../lib/catalog';
import { redirect } from 'next/navigation';
import { currentSession } from '../../../lib/customer';
import { razorpayConfig } from '../../../src/lib/razorpay';
import Checkout from './form';
export default async function Page() {
  const session = await currentSession();
  if (!session) redirect('/account');
  const config = razorpayConfig();
  if (!config) return <><h1>Checkout</h1><p>Checkout is temporarily unavailable. Please try again later.</p><a href="/#shop">Return to the collection</a></>;
  return <Checkout products={await catalog()} customer={session.customer} testMode={config.mode === 'test'}/>;
}
