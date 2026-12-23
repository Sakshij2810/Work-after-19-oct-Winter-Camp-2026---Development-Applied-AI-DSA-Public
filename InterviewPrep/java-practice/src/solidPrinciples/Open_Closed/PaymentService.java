package solidPrinciples.Open_Closed;

// wrong approach
// public class PyamentService {

//     public static void processPayment(String type) {
//         if (type.equals("UPI")) {
//             System.out.println("Proccessing UPI Payment.");
//         } else if (type.equals("CC")) {
//             System.out.println("Proccessing CC Payment.");
//         } else if (type.equals("Net Banking")) {
//             System.out.println("Proccessing Net Banking Payment.");
//         }
//     }

//     }

// right approach
public interface PaymentService {
    void proccessOrder();
}
