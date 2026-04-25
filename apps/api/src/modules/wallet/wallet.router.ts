import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../auth/auth.middleware';
import * as ctrl from './wallet.controller';

const router = Router();

// Strict rate limit on sends — prevent abuse
const sendLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many transfer attempts. Wait a minute.' } },
});

// Paystack webhook — no auth, signature verified in controller
// Must be registered BEFORE the requireAuth middleware
router.post('/webhook/paystack', ctrl.paystackWebhook);

router.use(requireAuth);

router.get('/balance', ctrl.getBalance);
router.get('/transactions', ctrl.getTransactions);
router.get('/resolve-account', ctrl.resolveAccount);  // Verify bank account name (for withdrawals)
router.post('/fund', ctrl.fundWallet);           // Initiate Paystack payment link
router.post('/fund/verify', ctrl.verifyFund);    // Verify after WebView callback
router.post('/send', sendLimit, ctrl.sendMoney);
router.post('/withdraw', sendLimit, ctrl.withdraw);
router.post('/airtime', sendLimit, ctrl.buyAirtime);
router.post('/bills', sendLimit, ctrl.payBill);

export { router as walletRouter };
