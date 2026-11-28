package com.relief.optimizer.dto;

import com.relief.optimizer.model.OrderPriority;
import com.relief.optimizer.model.SupplyType;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotEmpty;
import javax.validation.constraints.NotNull;
import javax.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

public class CreateOrderRequestDto {

    @NotNull(message = "Assigned worker ID is required")
    private Long workerId;

    @NotNull(message = "Distribution point ID is required")
    private Long distributionPointId;

    @NotBlank(message = "Order title is required")
    @Size(max = 200, message = "Order title must be at most 200 characters")
    private String title;

    @Size(max = 4000, message = "Instructions must be at most 4000 characters")
    private String instructions;

    @NotEmpty(message = "At least one supply type and quantity must be selected")
    private Map<SupplyType, Double> supplies = new LinkedHashMap<>();

    @NotNull(message = "Priority is required")
    private OrderPriority priority = OrderPriority.HIGH;

    @NotNull(message = "Deadline is required")
    private LocalDateTime deadline;

    public CreateOrderRequestDto() {}

    public Long getWorkerId() { return workerId; }
    public void setWorkerId(Long workerId) { this.workerId = workerId; }

    public Long getDistributionPointId() { return distributionPointId; }
    public void setDistributionPointId(Long distributionPointId) { this.distributionPointId = distributionPointId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }

    public Map<SupplyType, Double> getSupplies() { return supplies; }
    public void setSupplies(Map<SupplyType, Double> supplies) { this.supplies = supplies; }

    public OrderPriority getPriority() { return priority; }
    public void setPriority(OrderPriority priority) { this.priority = priority; }

    public LocalDateTime getDeadline() { return deadline; }
    public void setDeadline(LocalDateTime deadline) { this.deadline = deadline; }
}

