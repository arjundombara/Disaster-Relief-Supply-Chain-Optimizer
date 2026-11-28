package com.relief.optimizer.repository;

import com.relief.optimizer.model.Order;
import com.relief.optimizer.model.OrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findAllByOrderByCreatedAtDesc();
    List<Order> findByWorkerIdOrderByCreatedAtDesc(Long workerId);
    List<Order> findByStatusOrderByCreatedAtDesc(OrderStatus status);
    List<Order> findByWorkerIdAndStatusOrderByCreatedAtDesc(Long workerId, OrderStatus status);
}

