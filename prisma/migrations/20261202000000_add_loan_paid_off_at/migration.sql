-- Antes, payLoan borraba el préstamo entero al llegar su saldo a $0
-- ("AUTO-DELETE"). Esto hacía inaccesible para siempre el historial de pagos
-- de esa deuda (getLoanPayments busca el préstamo primero y rechaza si no
-- existe) justo en el momento en que más importa: cuando se terminó de
-- pagar. Ahora el préstamo se conserva, marcado con paidOffAt, y aparece en
-- una sección separada de "pagados" en vez de desaparecer.
ALTER TABLE "Loan" ADD COLUMN "paidOffAt" TIMESTAMP(3);
