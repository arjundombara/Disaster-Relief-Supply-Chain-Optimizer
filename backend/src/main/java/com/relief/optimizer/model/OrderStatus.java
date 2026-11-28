package com.relief.optimizer.model;

public enum OrderStatus {
    PENDING,
    ACCEPTED,
    REJECTED,
    IN_PROGRESS,
    COMPLETED;

    public boolean canTransitionTo(OrderStatus next) {
        if (next == null) {
            return false;
        }
        switch (this) {
            case PENDING:
                return next == ACCEPTED || next == REJECTED;
            case ACCEPTED:
                return next == IN_PROGRESS;
            case IN_PROGRESS:
                return next == COMPLETED;
            case REJECTED:
            case COMPLETED:
            default:
                return false;
        }
    }
}

