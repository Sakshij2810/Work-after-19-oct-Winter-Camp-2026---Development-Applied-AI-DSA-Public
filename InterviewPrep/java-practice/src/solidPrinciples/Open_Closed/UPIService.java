package solidPrinciples.Open_Closed;

public class UPIService implements PaymentService {
    @Override
    public void proccessOrder() {
        System.out.println("UPI Payments.");
    }

}
