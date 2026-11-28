package com.relief.optimizer.dto;

import com.relief.optimizer.model.Order;
import com.relief.optimizer.model.OrderPriority;
import com.relief.optimizer.model.OrderStatus;
import com.relief.optimizer.model.SeverityLevel;
import com.relief.optimizer.model.SupplyType;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

public class OrderDto {
    private Long id;
    private String orderCode;

    private Long adminId;
    private String adminUsername;
    private String adminName;

    private Long workerId;
    private String workerUsername;
    private String workerName;
    private String workerEmail;
    private String workerPhone;

    private Long distributionPointId;
    private String distributionPointCode;
    private String distributionPointName;
    private String distributionPointAddress;
    private Double distributionPointLatitude;
    private Double distributionPointLongitude;
    private SeverityLevel distributionPointSeverity;
    private Integer affectedPopulation;
    private String contactPerson;
    private String contactPhone;

    private Long disasterId;
    private String disasterName;
    private String disasterLocation;

    private String title;
    private String instructions;
    private Map<SupplyType, Double> supplies = new LinkedHashMap<>();
    private OrderPriority priority;
    private LocalDateTime deadline;
    private OrderStatus status;
    private Integer progressPercent;
    private String progressNote;
    private String rejectionReason;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private LocalDateTime acceptedAt;
    private LocalDateTime startedAt;
    private LocalDateTime completedAt;
    private LocalDateTime rejectedAt;

    public OrderDto() {}

    public static OrderDto fromEntity(Order order, String disasterName, String disasterLocation) {
        if (order == null) return null;

        OrderDto dto = new OrderDto();
        dto.setId(order.getId());
        dto.setOrderCode(order.getOrderCode());

        if (order.getAdmin() != null) {
            dto.setAdminId(order.getAdmin().getId());
            dto.setAdminUsername(order.getAdmin().getUsername());
            dto.setAdminName(order.getAdmin().getFullName());
        }

        if (order.getWorker() != null) {
            dto.setWorkerId(order.getWorker().getId());
            dto.setWorkerUsername(order.getWorker().getUsername());
            dto.setWorkerName(order.getWorker().getFullName());
            dto.setWorkerEmail(order.getWorker().getEmail());
            dto.setWorkerPhone(order.getWorker().getPhone());
        }

        if (order.getDistributionPoint() != null) {
            dto.setDistributionPointId(order.getDistributionPoint().getId());
            dto.setDistributionPointCode(order.getDistributionPoint().getCode());
            dto.setDistributionPointName(order.getDistributionPoint().getName());
            dto.setDistributionPointAddress(order.getDistributionPoint().getAddress());
            dto.setDistributionPointLatitude(order.getDistributionPoint().getLatitude());
            dto.setDistributionPointLongitude(order.getDistributionPoint().getLongitude());
            dto.setDistributionPointSeverity(order.getDistributionPoint().getSeverity());
            dto.setAffectedPopulation(order.getDistributionPoint().getAffectedPopulation());
            dto.setContactPerson(order.getDistributionPoint().getContactPerson());
            dto.setContactPhone(order.getDistributionPoint().getPhone());
            dto.setDisasterId(order.getDistributionPoint().getDisasterId());
        }

        dto.setDisasterName(disasterName);
        dto.setDisasterLocation(disasterLocation);
        dto.setTitle(order.getTitle());
        dto.setInstructions(order.getInstructions());
        dto.setSupplies(order.getSupplies() != null ? new LinkedHashMap<>(order.getSupplies()) : new LinkedHashMap<>());
        dto.setPriority(order.getPriority());
        dto.setDeadline(order.getDeadline());
        dto.setStatus(order.getStatus());
        dto.setProgressPercent(order.getProgressPercent());
        dto.setProgressNote(order.getProgressNote());
        dto.setRejectionReason(order.getRejectionReason());
        dto.setCreatedAt(order.getCreatedAt());
        dto.setUpdatedAt(order.getUpdatedAt());
        dto.setAcceptedAt(order.getAcceptedAt());
        dto.setStartedAt(order.getStartedAt());
        dto.setCompletedAt(order.getCompletedAt());
        dto.setRejectedAt(order.getRejectedAt());

        return dto;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getOrderCode() { return orderCode; }
    public void setOrderCode(String orderCode) { this.orderCode = orderCode; }

    public Long getAdminId() { return adminId; }
    public void setAdminId(Long adminId) { this.adminId = adminId; }

    public String getAdminUsername() { return adminUsername; }
    public void setAdminUsername(String adminUsername) { this.adminUsername = adminUsername; }

    public String getAdminName() { return adminName; }
    public void setAdminName(String adminName) { this.adminName = adminName; }

    public Long getWorkerId() { return workerId; }
    public void setWorkerId(Long workerId) { this.workerId = workerId; }

    public String getWorkerUsername() { return workerUsername; }
    public void setWorkerUsername(String workerUsername) { this.workerUsername = workerUsername; }

    public String getWorkerName() { return workerName; }
    public void setWorkerName(String workerName) { this.workerName = workerName; }

    public String getWorkerEmail() { return workerEmail; }
    public void setWorkerEmail(String workerEmail) { this.workerEmail = workerEmail; }

    public String getWorkerPhone() { return workerPhone; }
    public void setWorkerPhone(String workerPhone) { this.workerPhone = workerPhone; }

    public Long getDistributionPointId() { return distributionPointId; }
    public void setDistributionPointId(Long distributionPointId) { this.distributionPointId = distributionPointId; }

    public String getDistributionPointCode() { return distributionPointCode; }
    public void setDistributionPointCode(String distributionPointCode) { this.distributionPointCode = distributionPointCode; }

    public String getDistributionPointName() { return distributionPointName; }
    public void setDistributionPointName(String distributionPointName) { this.distributionPointName = distributionPointName; }

    public String getDistributionPointAddress() { return distributionPointAddress; }
    public void setDistributionPointAddress(String distributionPointAddress) { this.distributionPointAddress = distributionPointAddress; }

    public Double getDistributionPointLatitude() { return distributionPointLatitude; }
    public void setDistributionPointLatitude(Double distributionPointLatitude) { this.distributionPointLatitude = distributionPointLatitude; }

    public Double getDistributionPointLongitude() { return distributionPointLongitude; }
    public void setDistributionPointLongitude(Double distributionPointLongitude) { this.distributionPointLongitude = distributionPointLongitude; }

    public SeverityLevel getDistributionPointSeverity() { return distributionPointSeverity; }
    public void setDistributionPointSeverity(SeverityLevel distributionPointSeverity) { this.distributionPointSeverity = distributionPointSeverity; }

    public Integer getAffectedPopulation() { return affectedPopulation; }
    public void setAffectedPopulation(Integer affectedPopulation) { this.affectedPopulation = affectedPopulation; }

    public String getContactPerson() { return contactPerson; }
    public void setContactPerson(String contactPerson) { this.contactPerson = contactPerson; }

    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }

    public Long getDisasterId() { return disasterId; }
    public void setDisasterId(Long disasterId) { this.disasterId = disasterId; }

    public String getDisasterName() { return disasterName; }
    public void setDisasterName(String disasterName) { this.disasterName = disasterName; }

    public String getDisasterLocation() { return disasterLocation; }
    public void setDisasterLocation(String disasterLocation) { this.disasterLocation = disasterLocation; }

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

    public OrderStatus getStatus() { return status; }
    public void setStatus(OrderStatus status) { this.status = status; }

    public Integer getProgressPercent() { return progressPercent; }
    public void setProgressPercent(Integer progressPercent) { this.progressPercent = progressPercent; }

    public String getProgressNote() { return progressNote; }
    public void setProgressNote(String progressNote) { this.progressNote = progressNote; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public LocalDateTime getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(LocalDateTime acceptedAt) { this.acceptedAt = acceptedAt; }

    public LocalDateTime getStartedAt() { return startedAt; }
    public void setStartedAt(LocalDateTime startedAt) { this.startedAt = startedAt; }

    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }

    public LocalDateTime getRejectedAt() { return rejectedAt; }
    public void setRejectedAt(LocalDateTime rejectedAt) { this.rejectedAt = rejectedAt; }
}

