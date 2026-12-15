// WireCharge AI - Optional Angular 18 Enterprise Fleet Monitor Component Demonstration
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';

interface FleetStat {
  stationCode: string;
  name: string;
  chargingMode: string;
  availableSlots: number;
  totalSlots: number;
}

@Component({
  selector: 'wc-angular-fleet-monitor',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="wc-panel">
      <h2>WireCharge AI — Angular Enterprise Station Monitor (Optional Module)</h2>
      <p class="sim-badge">Simulated Infrastructure Feed via /api/stations</p>
      <div class="grid">
        <div *ngFor="let st of stations" class="card">
          <strong>{{ st.stationCode }}</strong> — {{ st.name }}
          <div>Mode: {{ st.chargingMode }} | Slots: {{ st.availableSlots }}/{{ st.totalSlots }}</div>
        </div>
      </div>
    </section>
  `,
})
export class FleetMonitorComponent implements OnInit {
  private http = inject(HttpClient);
  stations: FleetStat[] = [];

  ngOnInit(): void {
    this.http.get<{ stations: FleetStat[] }>('/api/stations').subscribe((res) => {
      this.stations = res.stations || [];
    });
  }
}
