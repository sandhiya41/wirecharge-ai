// WireCharge AI - Optional Golang High-Throughput Telemetry Ingestion & Aggregator
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"sync/atomic"
	"time"
)

type TelemetryFrame struct {
	VehicleID     string  `json:"vehicleId"`
	Mode          string  `json:"mode"`
	PowerKw       float64 `json:"powerKw"`
	SocPct        float64 `json:"socPct"`
	RoadSegmentID string  `json:"roadSegmentId"`
	IsSimulated   bool    `json:"isSimulated"`
}

var ingestedCount atomic.Int64

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":          "healthy",
			"service":         "wirecharge-go-telemetry",
			"framesProcessed": ingestedCount.Load(),
		})
	})

	mux.HandleFunc("/api/go/telemetry/ingest", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		var frame TelemetryFrame
		if err := json.NewDecoder(r.Body).Decode(&frame); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		count := ingestedCount.Add(1)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"accepted":    true,
			"sequence":    count,
			"receivedAt":  time.Now().UTC().Format(time.RFC3339),
			"isSimulated": true,
		})
	})

	log.Println("[WireCharge Go Telemetry] Listening on :8090")
	log.Fatal(http.ListenAndServe(":8090", mux))
}
