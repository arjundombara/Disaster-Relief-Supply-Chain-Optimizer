package com.relief.optimizer.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.relief.optimizer.dto.CreateOrderRequestDto;
import com.relief.optimizer.dto.LoginRequestDto;
import com.relief.optimizer.dto.UpdateOrderStatusRequestDto;
import com.relief.optimizer.model.*;
import com.relief.optimizer.repository.DistributionPointRepository;
import com.relief.optimizer.repository.NotificationRepository;
import com.relief.optimizer.repository.OrderRepository;
import com.relief.optimizer.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@DisplayName("Admin-to-Worker Order Assignment Integration Tests")
public class OrderControllerIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private DistributionPointRepository dpRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private NotificationRepository notificationRepository;

    private String adminToken;
    private String worker1Token;
    private String worker2Token;
    private User worker1;
    private User worker2;
    private DistributionPoint distributionPoint;

    @BeforeEach
    public void setUp() throws Exception {
        orderRepository.deleteAll();
        notificationRepository.deleteAll();

        adminToken = loginAndGetToken("admin", "Admin@Relief2026!");
        worker1Token = loginAndGetToken("worker1", "Worker@Relief2026!");
        worker2Token = loginAndGetToken("worker2", "Worker@Relief2026!");

        worker1 = userRepository.findByUsername("worker1").orElseThrow();
        worker2 = userRepository.findByUsername("worker2").orElseThrow();

        distributionPoint = dpRepository.findByCode("TEST-ORD-DP1")
                .orElseGet(() -> dpRepository.save(new DistributionPoint(
                        null,
                        "TEST-ORD-DP1",
                        "Test Coastal Camp",
                        17.6868,
                        83.2185,
                        "Visakhapatnam Port",
                        "Anitha Reddy",
                        "+91-8912345678",
                        SeverityLevel.CRITICAL,
                        5,
                        12000,
                        "ACTIVE",
                        80.0,
                        200.0,
                        30.0,
                        10.0
                )));
    }

    private String loginAndGetToken(String username, String password) throws Exception {
        LoginRequestDto login = new LoginRequestDto(username, password);
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    private CreateOrderRequestDto buildSampleOrderRequest(Long workerId) {
        CreateOrderRequestDto req = new CreateOrderRequestDto();
        req.setWorkerId(workerId);
        req.setDistributionPointId(distributionPoint.getId());
        req.setTitle("Urgent Cyclone Food & Water Dispatch");
        req.setInstructions("Deliver to South Pier Warehouse and collect coordinator sign-off.");
        Map<SupplyType, Double> supplies = new LinkedHashMap<>();
        supplies.put(SupplyType.FOOD, 120.0);
        supplies.put(SupplyType.WATER, 300.0);
        supplies.put(SupplyType.MEDICINE, 25.0);
        supplies.put(SupplyType.SHELTER, 10.0);
        req.setSupplies(supplies);
        req.setPriority(OrderPriority.CRITICAL);
        req.setDeadline(LocalDateTime.now().plusHours(12));
        return req;
    }

    @Test
    @DisplayName("ORD-01: Unauthenticated and Worker users cannot create or list all orders")
    public void testOrderCreationAuthorization() throws Exception {
        CreateOrderRequestDto req = buildSampleOrderRequest(worker1.getId());

        // Unauthenticated -> 401
        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isUnauthorized());

        // Worker cannot create order -> 403
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + worker1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());

        // Worker cannot list all orders -> 403
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ORD-02: End-to-end lifecycle PENDING -> ACCEPTED -> IN_PROGRESS -> COMPLETED with notifications & isolation")
    public void testFullOrderLifecycleAndNotifications() throws Exception {
        CreateOrderRequestDto req = buildSampleOrderRequest(worker1.getId());

        // 1. Admin creates order for worker1
        MvcResult createRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("PENDING")))
                .andExpect(jsonPath("$.priority", is("CRITICAL")))
                .andExpect(jsonPath("$.workerId", is(worker1.getId().intValue())))
                .andExpect(jsonPath("$.distributionPointId", is(distributionPoint.getId().intValue())))
                .andExpect(jsonPath("$.distributionPointLatitude", is(17.6868)))
                .andExpect(jsonPath("$.distributionPointLongitude", is(83.2185)))
                .andExpect(jsonPath("$.supplies.FOOD", is(120.0)))
                .andExpect(jsonPath("$.supplies.WATER", is(300.0)))
                .andReturn();

        Long orderId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // 2. Verify worker1 receives notification
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].notificationType", hasItem("ORDER_ASSIGNED")));

        // 3. Verify worker1 sees the order, worker2 does NOT see it
        mockMvc.perform(get("/api/orders/my-orders")
                        .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id", is(orderId.intValue())));

        mockMvc.perform(get("/api/orders/my-orders")
                        .header("Authorization", "Bearer " + worker2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // 4. Verify worker2 cannot access or mutate worker1's order -> 403
        mockMvc.perform(get("/api/orders/" + orderId)
                        .header("Authorization", "Bearer " + worker2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/orders/" + orderId + "/accept")
                        .header("Authorization", "Bearer " + worker2Token))
                .andExpect(status().isForbidden());

        // 5. Invalid transition: worker1 cannot start a PENDING order directly
        mockMvc.perform(put("/api/orders/" + orderId + "/start")
                        .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isBadRequest());

        // 6. Worker1 accepts order -> ACCEPTED
        mockMvc.perform(put("/api/orders/" + orderId + "/accept")
                        .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ACCEPTED")));

        // 7. Worker1 starts order -> IN_PROGRESS
        mockMvc.perform(put("/api/orders/" + orderId + "/start")
                        .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("IN_PROGRESS")))
                .andExpect(jsonPath("$.progressPercent", greaterThan(0)));

        // 8. Worker1 updates progress
        UpdateOrderStatusRequestDto progressReq = new UpdateOrderStatusRequestDto();
        progressReq.setProgressPercent(70);
        progressReq.setNotes("Passed highway checkpoint, 15km from coastal camp.");
        mockMvc.perform(put("/api/orders/" + orderId + "/progress")
                        .header("Authorization", "Bearer " + worker1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(progressReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progressPercent", is(70)))
                .andExpect(jsonPath("$.progressNote", containsString("coastal camp")));

        // 9. Worker1 completes order -> COMPLETED
        UpdateOrderStatusRequestDto completeReq = new UpdateOrderStatusRequestDto();
        completeReq.setNotes("All supplies handed over to camp coordinator.");
        mockMvc.perform(put("/api/orders/" + orderId + "/complete")
                        .header("Authorization", "Bearer " + worker1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(completeReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("COMPLETED")))
                .andExpect(jsonPath("$.progressPercent", is(100)));

        // 10. Admin sees COMPLETED status and received notifications for ACCEPT, START, COMPLETE
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status", is("COMPLETED")));

        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].notificationType",
                        hasItems("ORDER_ACCEPTED", "ORDER_STARTED", "ORDER_COMPLETED")));
    }

    @Test
    @DisplayName("ORD-03: Worker can reject a PENDING order and Admin is notified")
    public void testRejectOrderFlow() throws Exception {
        CreateOrderRequestDto req = buildSampleOrderRequest(worker2.getId());

        MvcResult createRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        Long orderId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        UpdateOrderStatusRequestDto rejectReq = new UpdateOrderStatusRequestDto();
        rejectReq.setReason("Truck axle damaged, cannot reach coastal sector.");

        mockMvc.perform(put("/api/orders/" + orderId + "/reject")
                        .header("Authorization", "Bearer " + worker2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(rejectReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REJECTED")))
                .andExpect(jsonPath("$.rejectionReason", containsString("Truck axle damaged")));

        // Cannot start a REJECTED order
        mockMvc.perform(put("/api/orders/" + orderId + "/start")
                        .header("Authorization", "Bearer " + worker2Token))
                .andExpect(status().isBadRequest());

        // Admin receives rejection notification
        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].notificationType", hasItem("ORDER_REJECTED")));

        assertEquals(OrderStatus.REJECTED, orderRepository.findById(orderId).orElseThrow().getStatus());
    }
}

