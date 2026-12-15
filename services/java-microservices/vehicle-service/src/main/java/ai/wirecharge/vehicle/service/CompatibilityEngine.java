package ai.wirecharge.vehicle.service;

import org.springframework.stereotype.Service;
import java.util.Map;

@Service
public class CompatibilityEngine {

    public record CompatibilityReport(
            String compatibilityCode,
            String statusLabel,
            boolean supportsDynamicWireless,
            boolean supportsStaticWireless,
            boolean supportsConventional,
            String advisory
    ) {}

    public CompatibilityReport evaluate(String wirelessCompatibility) {
        String code = wirelessCompatibility == null ? "unknown" : wirelessCompatibility;
        return switch (code) {
            case "dynamic_and_static" -> new CompatibilityReport(
                    code,
                    "Dynamic wireless charging compatible",
                    true,
                    true,
                    true,
                    "Certified dual-mode inductive receiver coil (SAE J2954 / IPT-Dynamic) + wired fast charge."
            );
            case "static_only" -> new CompatibilityReport(
                    code,
                    "Static wireless charging compatible",
                    false,
                    true,
                    true,
                    "Equipped with stationary resonant pad receiver. Dynamic road charging is disabled."
            );
            case "conventional_only" -> new CompatibilityReport(
                    code,
                    "Conventional charging only",
                    false,
                    false,
                    true,
                    "No inductive receiver installed. Restricted to conventional wired stations."
            );
            default -> new CompatibilityReport(
                    "unknown",
                    "Compatibility information unavailable",
                    false,
                    false,
                    true,
                    "Hardware verification pending. Restricted to conventional stations."
            );
        };
    }

    public Map<String, Object> verifyStationMatch(String wirelessCompatibility, String stationMode) {
        CompatibilityReport report = evaluate(wirelessCompatibility);
        boolean compatible = switch (stationMode) {
            case "dynamic_wireless" -> report.supportsDynamicWireless();
            case "static_wireless" -> report.supportsStaticWireless();
            default -> report.supportsConventional();
        };
        return Map.of(
                "compatible", compatible,
                "statusLabel", report.statusLabel(),
                "stationMode", stationMode,
                "advisory", report.advisory()
        );
    }
}
