package solidPrinciples.Open_Closed;

public class CCService implements PaymentService {
    @Override
    public void proccessOrder() {
        System.out.println("CC Payments.");
    }
}
