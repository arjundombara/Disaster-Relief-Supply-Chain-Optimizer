package com.relief.optimizer.dto;

import javax.validation.constraints.Max;
import javax.validation.constraints.Min;
import javax.validation.constraints.Size;

public class UpdateOrderStatusRequestDto {

    @Size(max = 1000, message = "Notes must be at most 1000 characters")
    private String notes;

    @Size(max = 1000, message = "Reason must be at most 1000 characters")
    private String reason;

    @Min(value = 0, message = "Progress percent must be >= 0")
    @Max(value = 100, message = "Progress percent must be <= 100")
    private Integer progressPercent;

    public UpdateOrderStatusRequestDto() {}

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public Integer getProgressPercent() { return progressPercent; }
    public void setProgressPercent(Integer progressPercent) { this.progressPercent = progressPercent; }
}

