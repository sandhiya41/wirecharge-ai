package ai.wirecharge.vehicle;

import ai.wirecharge.vehicle.service.CompatibilityEngine;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CompatibilityEngineTest {

    private final CompatibilityEngine engine = new CompatibilityEngine();

    @Test
    void conventionalOnlyVehicleIsBlockedFromDynamicWireless() {
        var result = engine.verifyStationMatch("conventional_only", "dynamic_wireless");
        assertEquals(false, result.get("compatible"));
        assertEquals("Conventional charging only", result.get("statusLabel"));
    }

    @Test
    void dualModeVehicleSupportsAllChargingModes() {
        assertEquals(true, engine.verifyStationMatch("dynamic_and_static", "dynamic_wireless").get("compatible"));
        assertEquals(true, engine.verifyStationMatch("dynamic_and_static", "static_wireless").get("compatible"));
        assertEquals(true, engine.verifyStationMatch("dynamic_and_static", "conventional").get("compatible"));
    }
}
