package ai.wirecharge.vehicle.controller;

import ai.wirecharge.vehicle.service.CompatibilityEngine;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/vehicles")
public class VehicleCompatibilityController {

    private final CompatibilityEngine compatibilityEngine;

    public VehicleCompatibilityController(CompatibilityEngine compatibilityEngine) {
        this.compatibilityEngine = compatibilityEngine;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "healthy", "service", "wirecharge-java-vehicle-service");
    }

    @PostMapping("/compatibility/verify")
    public Map<String, Object> verify(@RequestBody Map<String, String> payload) {
        String compat = payload.getOrDefault("wirelessCompatibility", "unknown");
        String stationMode = payload.getOrDefault("stationMode", "conventional");
        return compatibilityEngine.verifyStationMatch(compat, stationMode);
    }
}
