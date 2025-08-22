import express from 'express';
import Stripe from 'stripe';
export default function billingRouter(){
  const r=express.Router();
  const stripeKey=process.env.STRIPE_SECRET;
  const stripe=stripeKey ? new Stripe(stripeKey) : null;

  r.post('/checkout-session', async (req,res)=>{
    if(!stripe) return res.status(501).json({ error:'Stripe not configured' });
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: req.body.price_id, quantity: 1 }],
      success_url: (process.env.FRONTEND_URL||'http://localhost:19006') + '/success',
      cancel_url: (process.env.FRONTEND_URL||'http://localhost:19006') + '/billing'
    });
    res.json({ url: session.url });
  });

  r.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    // Validate with STRIPE_WEBHOOK_SECRET in production.
    res.json({ received: true });
  });
  return r;
}
