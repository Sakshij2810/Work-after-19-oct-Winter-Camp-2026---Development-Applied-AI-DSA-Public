package solidPrinciples.Liskov_Substitution;

public interface Payment extends NonRefundablePayment {
    void refund();
}
