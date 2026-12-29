package vn.cham.ghichip.core;

/** Lỗi hiểu được, câu chữ hiện thẳng cho người dùng. */
public class ChipException extends Exception {
    /** Mã trả lời của chip, 0 nếu lỗi không đến từ chip. */
    public final int sw;

    public ChipException(String message, int sw) {
        super(message);
        this.sw = sw;
    }

    public ChipException(String message) {
        this(message, 0);
    }
}
