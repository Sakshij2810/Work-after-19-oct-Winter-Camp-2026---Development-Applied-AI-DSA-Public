package solidPrinciples.Liskov_Substitution;

public class Crypto implements NonRefundablePayment {
    @Override
    public void pay() {
        System.out.println("Crypto pay.");
    }

    // @Override
    // public void refund() {
    // throw new UnsupportedOperationException("Refund not supported.");
    // }
}
