package com.relief.optimizer.service;

import com.relief.optimizer.dto.CreateOrderRequestDto;
import com.relief.optimizer.dto.OrderDto;
import com.relief.optimizer.dto.UpdateOrderStatusRequestDto;
import com.relief.optimizer.exception.InvalidStatusTransitionException;
import com.relief.optimizer.exception.ResourceNotFoundException;
import com.relief.optimizer.exception.ValidationException;
import com.relief.optimizer.model.*;
import com.relief.optimizer.repository.DisasterRepository;
import com.relief.optimizer.repository.DistributionPointRepository;
import com.relief.optimizer.repository.OrderRepository;
import com.relief.optimizer.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class OrderService {

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final DistributionPointRepository distributionPointRepository;
    private final DisasterRepository disasterRepository;
    private final NotificationService notificationService;

    @Autowired
    public OrderService(OrderRepository orderRepository,
                        UserRepository userRepository,
                        DistributionPointRepository distributionPointRepository,
                        DisasterRepository disasterRepository,
                        NotificationService notificationService) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.distributionPointRepository = distributionPointRepository;
        this.disasterRepository = disasterRepository;
        this.notificationService = notificationService;
    }

    public OrderDto createOrder(CreateOrderRequestDto request, Long adminId) {
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Admin user not found: " + adminId));
        if (admin.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only administrators can create and assign orders.");
        }

        User worker = userRepository.findById(request.getWorkerId())
                .orElseThrow(() -> new ResourceNotFoundException("Worker not found with id: " + request.getWorkerId()));
        if (worker.getRole() != Role.WORKER) {
            throw new ValidationException("Selected user is not a registered field worker.");
        }
        if (!Boolean.TRUE.equals(worker.getActive())) {
            throw new ValidationException("Cannot assign order to a disabled worker account.");
        }
        if (worker.getApprovalStatus() != WorkerApprovalStatus.APPROVED) {
            throw new ValidationException("Cannot assign order to a worker whose account is not approved.");
        }

        DistributionPoint dp = distributionPointRepository.findById(request.getDistributionPointId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Distribution point not found with id: " + request.getDistributionPointId()));

        Map<SupplyType, Double> cleanedSupplies = validateAndNormalizeSupplies(request.getSupplies());

        Order order = new Order();
        order.setOrderCode("ORD-TMP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        order.setAdmin(admin);
        order.setWorker(worker);
        order.setDistributionPoint(dp);
        order.setTitle(request.getTitle().trim());
        order.setInstructions(request.getInstructions() != null ? request.getInstructions().trim() : "");
        order.setSupplies(cleanedSupplies);
        order.setPriority(request.getPriority() != null ? request.getPriority() : OrderPriority.HIGH);
        order.setDeadline(request.getDeadline());
        order.setStatus(OrderStatus.PENDING);
        order.setProgressPercent(0);
        order.setCreatedAt(LocalDateTime.now());
        order.setUpdatedAt(LocalDateTime.now());

        Order saved = orderRepository.save(order);
        saved.setOrderCode(String.format("ORD-%04d", saved.getId()));
        saved = orderRepository.save(saved);

        String supplySummary = formatSupplySummary(cleanedSupplies);
        notificationService.create(
                worker.getUsername(),
                String.format("New %s order %s (%s) assigned for %s. Supplies: %s",
                        saved.getPriority().name(),
                        saved.getOrderCode(),
                        saved.getTitle(),
                        dp.getName(),
                        supplySummary),
                "ORDER_ASSIGNED",
                saved.getOrderCode(),
                saved.getId()
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getAllOrders() {
        return orderRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getOrdersForWorker(Long workerId) {
        if (workerId == null) {
            throw new AccessDeniedException("Authenticated worker ID is required.");
        }
        return orderRepository.findByWorkerIdOrderByCreatedAtDesc(workerId).stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public OrderDto getOrderById(Long orderId, Long actorId, String actorRole) {
        Order order = findOrderOrThrow(orderId);
        verifyOrderReadAccess(order, actorId, actorRole);
        return toDto(order);
    }

    public OrderDto acceptOrder(Long orderId, Long workerId, UpdateOrderStatusRequestDto request) {
        Order order = findOrderOrThrow(orderId);
        verifyAssignedWorker(order, workerId);

        if (!order.getStatus().canTransitionTo(OrderStatus.ACCEPTED)) {
            throw new InvalidStatusTransitionException(
                    "Cannot accept order in status " + order.getStatus() + ". Only PENDING orders can be accepted.");
        }

        order.setStatus(OrderStatus.ACCEPTED);
        order.setAcceptedAt(LocalDateTime.now());
        order.setUpdatedAt(LocalDateTime.now());
        if (request != null && request.getNotes() != null && !request.getNotes().trim().isEmpty()) {
            order.setProgressNote(request.getNotes().trim());
        }

        Order saved = orderRepository.save(order);

        notifyAdmins(
                saved,
                String.format("Order %s (%s) ACCEPTED by worker %s.",
                        saved.getOrderCode(), saved.getTitle(), saved.getWorker().getFullName()),
                "ORDER_ACCEPTED"
        );

        return toDto(saved);
    }

    public OrderDto rejectOrder(Long orderId, Long workerId, UpdateOrderStatusRequestDto request) {
        Order order = findOrderOrThrow(orderId);
        verifyAssignedWorker(order, workerId);

        if (!order.getStatus().canTransitionTo(OrderStatus.REJECTED)) {
            throw new InvalidStatusTransitionException(
                    "Cannot reject order in status " + order.getStatus() + ". Only PENDING orders can be rejected.");
        }

        String reason = null;
        if (request != null) {
            if (request.getReason() != null && !request.getReason().trim().isEmpty()) {
                reason = request.getReason().trim();
            } else if (request.getNotes() != null && !request.getNotes().trim().isEmpty()) {
                reason = request.getNotes().trim();
            }
        }

        order.setStatus(OrderStatus.REJECTED);
        order.setRejectedAt(LocalDateTime.now());
        order.setUpdatedAt(LocalDateTime.now());
        order.setRejectionReason(reason);

        Order saved = orderRepository.save(order);

        String reasonSuffix = reason != null ? " Reason: " + reason : "";
        notifyAdmins(
                saved,
                String.format("Order %s (%s) REJECTED by worker %s.%s",
                        saved.getOrderCode(), saved.getTitle(), saved.getWorker().getFullName(), reasonSuffix),
                "ORDER_REJECTED"
        );

        return toDto(saved);
    }

    public OrderDto startOrder(Long orderId, Long workerId, UpdateOrderStatusRequestDto request) {
        Order order = findOrderOrThrow(orderId);
        verifyAssignedWorker(order, workerId);

        if (!order.getStatus().canTransitionTo(OrderStatus.IN_PROGRESS)) {
            throw new InvalidStatusTransitionException(
                    "Cannot start order in status " + order.getStatus() + ". Order must be ACCEPTED before starting.");
        }

        order.setStatus(OrderStatus.IN_PROGRESS);
        order.setStartedAt(LocalDateTime.now());
        order.setUpdatedAt(LocalDateTime.now());
        int initialProgress = 25;
        if (request != null && request.getProgressPercent() != null
                && request.getProgressPercent() > 0 && request.getProgressPercent() < 100) {
            initialProgress = request.getProgressPercent();
        }
        order.setProgressPercent(initialProgress);
        if (request != null && request.getNotes() != null && !request.getNotes().trim().isEmpty()) {
            order.setProgressNote(request.getNotes().trim());
        }

        Order saved = orderRepository.save(order);

        notifyAdmins(
                saved,
                String.format("Order %s (%s) is now IN PROGRESS. Worker %s has started execution.",
                        saved.getOrderCode(), saved.getTitle(), saved.getWorker().getFullName()),
                "ORDER_STARTED"
        );

        return toDto(saved);
    }

    public OrderDto updateProgress(Long orderId, Long workerId, UpdateOrderStatusRequestDto request) {
        Order order = findOrderOrThrow(orderId);
        verifyAssignedWorker(order, workerId);

        if (order.getStatus() != OrderStatus.IN_PROGRESS && order.getStatus() != OrderStatus.ACCEPTED) {
            throw new InvalidStatusTransitionException(
                    "Progress can only be updated when order is ACCEPTED or IN_PROGRESS (current: " + order.getStatus() + ").");
        }

        if (order.getStatus() == OrderStatus.ACCEPTED) {
            order.setStatus(OrderStatus.IN_PROGRESS);
            order.setStartedAt(LocalDateTime.now());
            notifyAdmins(
                    order,
                    String.format("Order %s (%s) is now IN PROGRESS. Worker %s started execution.",
                            order.getOrderCode(), order.getTitle(), order.getWorker().getFullName()),
                    "ORDER_STARTED"
            );
        }

        if (request != null) {
            if (request.getProgressPercent() != null) {
                int pct = Math.max(0, Math.min(99, request.getProgressPercent()));
                order.setProgressPercent(pct);
            }
            if (request.getNotes() != null) {
                order.setProgressNote(request.getNotes().trim());
            }
        }
        order.setUpdatedAt(LocalDateTime.now());

        Order saved = orderRepository.save(order);
        return toDto(saved);
    }

    public OrderDto completeOrder(Long orderId, Long workerId, UpdateOrderStatusRequestDto request) {
        Order order = findOrderOrThrow(orderId);
        verifyAssignedWorker(order, workerId);

        if (!order.getStatus().canTransitionTo(OrderStatus.COMPLETED)) {
            throw new InvalidStatusTransitionException(
                    "Cannot complete order in status " + order.getStatus() + ". Order must be IN_PROGRESS before completing.");
        }

        order.setStatus(OrderStatus.COMPLETED);
        order.setCompletedAt(LocalDateTime.now());
        order.setUpdatedAt(LocalDateTime.now());
        order.setProgressPercent(100);
        if (request != null && request.getNotes() != null && !request.getNotes().trim().isEmpty()) {
            order.setProgressNote(request.getNotes().trim());
        }

        Order saved = orderRepository.save(order);

        notifyAdmins(
                saved,
                String.format("Order %s (%s) COMPLETED by worker %s at %s.",
                        saved.getOrderCode(),
                        saved.getTitle(),
                        saved.getWorker().getFullName(),
                        saved.getDistributionPoint().getName()),
                "ORDER_COMPLETED"
        );

        return toDto(saved);
    }

    private Order findOrderOrThrow(Long orderId) {
        return orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
    }

    private void verifyOrderReadAccess(Order order, Long actorId, String actorRole) {
        if (actorId == null || actorRole == null) {
            throw new AccessDeniedException("Valid authentication is required.");
        }
        if ("ADMIN".equalsIgnoreCase(actorRole)) {
            return;
        }
        if ("WORKER".equalsIgnoreCase(actorRole)
                && order.getWorker() != null
                && order.getWorker().getId().equals(actorId)) {
            return;
        }
        throw new AccessDeniedException("You are not authorized to view this order.");
    }

    private void verifyAssignedWorker(Order order, Long workerId) {
        if (workerId == null || order.getWorker() == null || !order.getWorker().getId().equals(workerId)) {
            throw new AccessDeniedException("You are not authorized to modify another worker's order.");
        }
    }

    private Map<SupplyType, Double> validateAndNormalizeSupplies(Map<SupplyType, Double> rawSupplies) {
        if (rawSupplies == null || rawSupplies.isEmpty()) {
            throw new ValidationException("At least one supply type and quantity must be provided.");
        }

        Map<SupplyType, Double> cleaned = new LinkedHashMap<>();
        for (Map.Entry<SupplyType, Double> entry : rawSupplies.entrySet()) {
            SupplyType type = entry.getKey();
            Double qty = entry.getValue();
            if (type == null) {
                throw new ValidationException("Supply type cannot be null.");
            }
            if (qty == null || qty.isNaN() || qty.isInfinite() || qty <= 0) {
                throw new ValidationException("Quantity for " + type.name() + " must be greater than 0.");
            }
            cleaned.put(type, qty);
        }

        if (cleaned.isEmpty()) {
            throw new ValidationException("At least one supply type with a positive quantity is required.");
        }
        return cleaned;
    }

    private String formatSupplySummary(Map<SupplyType, Double> supplies) {
        return supplies.entrySet().stream()
                .map(e -> String.format("%s: %.0f %s", e.getKey().name(), e.getValue(), e.getKey().getDefaultUnit()))
                .collect(Collectors.joining(", "));
    }

    private void notifyAdmins(Order order, String message, String type) {
        Set<String> notifiedUsernames = new LinkedHashSet<>();
        List<User> admins = userRepository.findByRole(Role.ADMIN);
        for (User admin : admins) {
            if (Boolean.TRUE.equals(admin.getActive()) && notifiedUsernames.add(admin.getUsername())) {
                notificationService.create(
                        admin.getUsername(),
                        message,
                        type,
                        order.getOrderCode(),
                        order.getId()
                );
            }
        }
        if (order.getAdmin() != null && notifiedUsernames.add(order.getAdmin().getUsername())) {
            notificationService.create(
                    order.getAdmin().getUsername(),
                    message,
                    type,
                    order.getOrderCode(),
                    order.getId()
            );
        }
    }

    private OrderDto toDto(Order order) {
        String disasterName = null;
        String disasterLocation = null;
        if (order.getDistributionPoint() != null && order.getDistributionPoint().getDisasterId() != null) {
            Optional<Disaster> disasterOpt = disasterRepository.findById(order.getDistributionPoint().getDisasterId());
            if (disasterOpt.isPresent()) {
                disasterName = disasterOpt.get().getName();
                disasterLocation = disasterOpt.get().getAffectedLocation();
            }
        }
        return OrderDto.fromEntity(order, disasterName, disasterLocation);
    }
}

