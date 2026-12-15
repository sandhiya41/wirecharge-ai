/**
 * WireCharge AI - C++17 IoT & Wireless Charging Hardware Simulator
 * =================================================================
 * Simulates:
 *  - Vehicle Battery Management System (BMS) telemetry (SoC, voltage, temp)
 *  - Dynamic wireless charging road coil segments & vehicle movement
 *  - Static wireless resonant pad alignment & coupling efficiency
 *  - JSON telemetry emission for backend ingestion
 */

#include <chrono>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

struct VehicleSimState {
    std::string vehicleId;
    std::string mode; // "dynamic_wireless" | "static_wireless" | "conventional"
    double batteryCapacityKwh;
    double socPct;
    double speedKmh;
    double maxPowerKw;
    int currentRoadSegment;
    double padAlignmentPct;
    double energyTransferredKwh;
};

struct TelemetryFrame {
    std::string vehicleId;
    std::string mode;
    double speedKmh;
    double powerKw;
    double efficiencyPct;
    double socPct;
    double packTempC;
    double energyDeltaKwh;
    std::string roadSegmentId;
    std::string padStatus;
    bool isSimulated = true;
};

class WireChargeHardwareSimulator {
public:
    explicit WireChargeHardwareSimulator(VehicleSimState initial)
        : state_(std::move(initial)), tickCount_(0) {}

    TelemetryFrame step(double dtSeconds) {
        tickCount_++;
        TelemetryFrame frame;
        frame.vehicleId = state_.vehicleId;
        frame.mode = state_.mode;

        double efficiency = 0.94;
        double powerKw = 0.0;

        if (state_.mode == "dynamic_wireless") {
            // Simulate highway speed oscillation & inductive coil handoff every 8 ticks
            state_.speedKmh = 68.0 + 12.0 * std::sin(tickCount_ * 0.35);
            state_.currentRoadSegment = (tickCount_ / 8) % 12 + 1;
            efficiency = 0.85 + 0.04 * std::cos(tickCount_ * 0.25);
            powerKw = std::min(state_.maxPowerKw, 65.0) * efficiency;
            frame.roadSegmentId = "DYN-SEG-" + std::to_string(state_.currentRoadSegment);
            frame.padStatus = "road_coil_energized";
        } else if (state_.mode == "static_wireless") {
            state_.speedKmh = 0.0;
            state_.padAlignmentPct = 94.0 + 3.0 * std::sin(tickCount_ * 0.2);
            efficiency = (state_.padAlignmentPct / 100.0) * 0.95;
            powerKw = std::min(state_.maxPowerKw, 22.0) * efficiency;
            frame.roadSegmentId = "STATIC-PAD-A1";
            frame.padStatus = "pad_coupled_aligned";
        } else {
            state_.speedKmh = 0.0;
            efficiency = 0.96;
            powerKw = std::min(state_.maxPowerKw, 120.0) * efficiency;
            frame.roadSegmentId = "CCS2-BAY-04";
            frame.padStatus = "dc_cable_locked";
        }

        // Taper charging power above 85% SoC (CC-CV battery curve)
        if (state_.socPct > 85.0) {
            powerKw *= std::max(0.25, (100.0 - state_.socPct) / 15.0);
        }

        double energyDelta = powerKw * (dtSeconds / 3600.0);
        if (state_.socPct < 100.0) {
            state_.energyTransferredKwh += energyDelta;
            state_.socPct = std::min(100.0, state_.socPct + (energyDelta / state_.batteryCapacityKwh) * 100.0);
        } else {
            powerKw = 0.0;
            energyDelta = 0.0;
        }

        frame.speedKmh = state_.speedKmh;
        frame.powerKw = powerKw;
        frame.efficiencyPct = efficiency * 100.0;
        frame.socPct = state_.socPct;
        frame.packTempC = 28.5 + (powerKw * 0.09);
        frame.energyDeltaKwh = energyDelta;
        return frame;
    }

    static std::string toJson(const TelemetryFrame& f) {
        std::ostringstream os;
        os << std::fixed << std::setprecision(3)
           << "{"
           << "\"vehicleId\":\"" << f.vehicleId << "\","
           << "\"mode\":\"" << f.mode << "\","
           << "\"speedKmh\":" << f.speedKmh << ","
           << "\"powerKw\":" << f.powerKw << ","
           << "\"efficiencyPct\":" << f.efficiencyPct << ","
           << "\"socPct\":" << f.socPct << ","
           << "\"packTempC\":" << f.packTempC << ","
           << "\"energyDeltaKwh\":" << f.energyDeltaKwh << ","
           << "\"roadSegmentId\":\"" << f.roadSegmentId << "\","
           << "\"padStatus\":\"" << f.padStatus << "\","
           << "\"isSimulated\":true,"
           << "\"source\":\"cpp-iot-simulator\""
           << "}";
        return os.str();
    }

private:
    VehicleSimState state_;
    int tickCount_;
};

int main(int argc, char* argv[]) {
    int iterations = (argc > 1) ? std::stoi(argv[1]) : 10;
    std::string mode = (argc > 2) ? argv[2] : "dynamic_wireless";

    VehicleSimState initial{
        "SIM-EV-001",
        mode,
        75.0,
        48.0,
        70.0,
        85.0,
        1,
        96.0,
        0.0
    };

    WireChargeHardwareSimulator sim(initial);
    for (int i = 0; i < iterations; ++i) {
        TelemetryFrame frame = sim.step(2.0);
        std::cout << WireChargeHardwareSimulator::toJson(frame) << std::endl;
        std::this_thread::sleep_for(std::chrono::milliseconds(200));
    }
    return 0;
}
