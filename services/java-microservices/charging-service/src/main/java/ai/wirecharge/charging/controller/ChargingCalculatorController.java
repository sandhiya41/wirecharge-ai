package ai.wirecharge.charging.controller;

import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/charging")
public class ChargingCalculatorController {

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "healthy", "service", "wirecharge-java-charging-service");
    }

    @PostMapping("/calculate")
    public Map<String, Object> calculateSessionMetrics(@RequestBody Map<String, Object> req) {
        double powerKw = ((Number) req.getOrDefault("powerKw", 50.0)).doubleValue();
        double durationMinutes = ((Number) req.getOrDefault("durationMinutes", 30.0)).doubleValue();
        double tariffUsd = ((Number) req.getOrDefault("tariffPerKwh", 0.28)).doubleValue();
        String mode = String.valueOf(req.getOrDefault("chargingMode", "static_wireless"));

        double efficiency = switch (mode) {
            case "dynamic_wireless" -> 0.88;
            case "static_wireless" -> 0.92;
            default -> 0.96;
        };

        double energyKwh = Math.round((powerKw * (durationMinutes / 60.0) * efficiency) * 100.0) / 100.0;
        double costUsd = Math.round((energyKwh * tariffUsd) * 100.0) / 100.0;

        return Map.of(
                "chargingMode", mode,
                "efficiencyFactor", efficiency,
                "energyDeliveredKwh", energyKwh,
                "estimatedCostUsd", costUsd,
                "isSimulated", true
        );
    }
}
