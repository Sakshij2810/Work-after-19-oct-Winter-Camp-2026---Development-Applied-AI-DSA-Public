package solidPrinciples.Open_Closed;

public class NetBanking implements PaymentService {
    @Override
    public void proccessOrder() {
        System.out.println("NetBanking payment.");
    }
}
