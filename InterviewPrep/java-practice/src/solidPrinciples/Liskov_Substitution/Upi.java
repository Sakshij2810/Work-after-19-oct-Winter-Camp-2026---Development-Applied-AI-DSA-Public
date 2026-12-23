package solidPrinciples.Liskov_Substitution;

public class Upi implements Payment {

    @Override
    public void pay() {
        System.out.println("Upi pay.");
    }

    @Override
    public void refund() {
        System.out.println("Upi refund.");
    }
}
