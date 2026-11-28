package com.relief.optimizer.controller;

import com.relief.optimizer.dto.CreateOrderRequestDto;
import com.relief.optimizer.dto.OrderDto;
import com.relief.optimizer.dto.UpdateOrderStatusRequestDto;
import com.relief.optimizer.repository.UserRepository;
import com.relief.optimizer.security.UserDetailsImpl;
import com.relief.optimizer.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import javax.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/orders")
@Tag(name = "Worker Orders", description = "Admin-to-Worker order assignment and lifecycle management")
public class OrderController {

    private final OrderService orderService;
    private final UserRepository userRepository;

    @Autowired
    public OrderController(OrderService orderService, UserRepository userRepository) {
        this.orderService = orderService;
        this.userRepository = userRepository;
    }

    private UserDetailsImpl getAuthenticatedUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("Valid authentication is required.");
        }

        if (authentication.getPrincipal() instanceof UserDetailsImpl) {
            return (UserDetailsImpl) authentication.getPrincipal();
        }

        String username = authentication.getName();
        return userRepository.findByUsername(username)
                .map(UserDetailsImpl::build)
                .orElseThrow(() -> new AccessDeniedException("Authenticated user not found: " + username));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create and assign a new order to a registered worker (Admin only)")
    public ResponseEntity<OrderDto> createOrder(
            @Valid @RequestBody CreateOrderRequestDto request,
            Authentication authentication) {
        UserDetailsImpl admin = getAuthenticatedUser(authentication);
        OrderDto created = orderService.createOrder(request, admin.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Retrieve all assigned orders across all workers (Admin only)")
    public ResponseEntity<List<OrderDto>> getAllOrders() {
        return ResponseEntity.ok(orderService.getAllOrders());
    }

    @GetMapping("/my-orders")
    @PreAuthorize("hasRole('WORKER')")
    @Operation(summary = "Retrieve orders assigned to the authenticated worker")
    public ResponseEntity<List<OrderDto>> getMyOrders(Authentication authentication) {
        UserDetailsImpl worker = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(orderService.getOrdersForWorker(worker.getId()));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'WORKER')")
    @Operation(summary = "Retrieve order details by ID (Admin or assigned Worker)")
    public ResponseEntity<OrderDto> getOrderById(
            @PathVariable Long id,
            Authentication authentication) {
        UserDetailsImpl user = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(orderService.getOrderById(id, user.getId(), user.getRole()));
    }

    @PutMapping("/{id}/accept")
    @PreAuthorize("hasRole('WORKER')")
    @Operation(summary = "Worker accepts an assigned order")
    public ResponseEntity<OrderDto> acceptOrder(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) UpdateOrderStatusRequestDto request,
            Authentication authentication) {
        UserDetailsImpl worker = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(orderService.acceptOrder(id, worker.getId(), request));
    }

    @PutMapping("/{id}/reject")
    @PreAuthorize("hasRole('WORKER')")
    @Operation(summary = "Worker rejects an assigned order")
    public ResponseEntity<OrderDto> rejectOrder(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) UpdateOrderStatusRequestDto request,
            Authentication authentication) {
        UserDetailsImpl worker = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(orderService.rejectOrder(id, worker.getId(), request));
    }

    @PutMapping("/{id}/start")
    @PreAuthorize("hasRole('WORKER')")
    @Operation(summary = "Worker starts working on an accepted order")
    public ResponseEntity<OrderDto> startOrder(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) UpdateOrderStatusRequestDto request,
            Authentication authentication) {
        UserDetailsImpl worker = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(orderService.startOrder(id, worker.getId(), request));
    }

    @PutMapping("/{id}/progress")
    @PreAuthorize("hasRole('WORKER')")
    @Operation(summary = "Worker updates progress note and percentage on an active order")
    public ResponseEntity<OrderDto> updateOrderProgress(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) UpdateOrderStatusRequestDto request,
            Authentication authentication) {
        UserDetailsImpl worker = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(orderService.updateProgress(id, worker.getId(), request));
    }

    @PutMapping("/{id}/complete")
    @PreAuthorize("hasRole('WORKER')")
    @Operation(summary = "Worker marks an in-progress order as completed")
    public ResponseEntity<OrderDto> completeOrder(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) UpdateOrderStatusRequestDto request,
            Authentication authentication) {
        UserDetailsImpl worker = getAuthenticatedUser(authentication);
        return ResponseEntity.ok(orderService.completeOrder(id, worker.getId(), request));
    }
}

