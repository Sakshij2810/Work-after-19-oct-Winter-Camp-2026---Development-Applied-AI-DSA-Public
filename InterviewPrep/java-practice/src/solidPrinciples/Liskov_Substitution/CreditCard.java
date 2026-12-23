package solidPrinciples.Liskov_Substitution;

public class CreditCard implements Payment {
    @Override
    public void pay() {
        System.out.println("CreditCard Pay.");
    }

    @Override
    public void refund() {
        System.out.println("CreditCard Refund.");
    }
}
