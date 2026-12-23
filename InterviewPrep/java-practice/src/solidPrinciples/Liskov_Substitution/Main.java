package solidPrinciples.Liskov_Substitution;

import java.util.List;

public class Main {

    public static void main(String[] args) {

        PaymentClient client = new PaymentClient();

        // List<Payment> paymentList = List.of(new Upi(), new CreditCard(), new
        // Crypto());
        List<Payment> paymentList = List.of(new Upi(), new CreditCard());

        for (Payment payment : paymentList) {
            client.processTransaction(payment);
        }

        NonRefundablePayment cryptoPayment = new Crypto();
        client.processTransaction(cryptoPayment);
    }
}
