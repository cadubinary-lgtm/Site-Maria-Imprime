ALTER TABLE orders
  ADD COLUMN payment_plan VARCHAR(30) NOT NULL DEFAULT 'integral' AFTER paymentStatus,
  ADD COLUMN amount_paid DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER payment_plan,
  ADD COLUMN amount_due DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER amount_paid;

UPDATE orders
SET amount_due = totalPrice
WHERE amount_due = 0 AND paymentStatus <> 'pago';

UPDATE orders
SET amount_paid = totalPrice, amount_due = 0
WHERE paymentStatus = 'pago';
