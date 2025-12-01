import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonList,
  IonItem,
  IonLabel,
  IonInput,
  IonButton,
  IonMenuButton,
  IonButtons,
  IonSelect,
  IonSelectOption
} from '@ionic/angular/standalone';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartOptions } from 'chart.js';
import { Auth, UserRecord } from '../services/auth';
import { Router } from '@angular/router';
import { CowService, Cow } from '../services/cow.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonButton,
    IonMenuButton,
    IonButtons,
    IonSelect,
    IonSelectOption,
    CommonModule,
    FormsModule,
    BaseChartDirective
  ],
})
export class HomePage implements OnInit {
  private auth = inject(Auth);
  private router = inject(Router);
  private cowService = inject(CowService);

  // Campos para registrar estudiante
  username: string = '';
  email: string = '';
  password: string = '';
  busy: boolean = false;
  message: string = '';

  // CRUD list / edit state
  users: UserRecord[] = [];
  editingUser: boolean = false;
  originalEditingUsername: string = '';
  editUsername: string = '';
  editEmail: string = '';
  editPassword: string = '';

  // Cows for filtering and liters
  cows: Cow[] = [];
  selectedCowId: string = '';
  liters: number = 0;

  // Dashboard
  totalDailyLiters: number = 0;
  totalMonthlyLiters: number = 0;
  cowMonthlyLiters: { cowName: string; liters: number }[] = [];
  filteredCowMonthlyLiters: { cowName: string; liters: number }[] = [];
  maxLiters: number = 1; // To avoid division by zero
  dailyChange: number = 0; // Percentage change from yesterday
  monthlyChange: number = 0; // Percentage change from last month
  selectedCowForLiters: string = ''; // Selected cow to show monthly liters
  chartData: ChartConfiguration<'line'>['data'] = { labels: [], datasets: [] };
  chartDataDaily: ChartConfiguration<'bar'>['data'] = { labels: [], datasets: [] };
    chartMessage: string = '';
    chartHasData: boolean = false;
  chartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: true },
      tooltip: { mode: 'index', intersect: false },
    },
    interaction: {
      mode: 'nearest',
      axis: 'x',
      intersect: false,
    },
    scales: {
      x: {
        display: true,
        title: { display: true, text: 'Mes', color: '#154b18' },
        grid: { color: 'rgba(20,75,24,0.06)' },
        ticks: { color: '#154b18' }
      },
      y: {
        display: true,
        title: { display: true, text: 'Litros', color: '#154b18' },
        grid: { color: 'rgba(20,75,24,0.06)' },
        ticks: { color: '#154b18' }
      }
    }
  };
  
  // Keep a reference to the chart for manual updates
  @ViewChild(BaseChartDirective) chartRef?: BaseChartDirective;

  ngOnInit() {
    this.loadUsers();
    this.loadCows();
    // prepare chart after cows are loaded
    this.prepareChartData();
  }

  async loadUsers() {
    try {
      this.users = await this.auth.listUsers();
    } catch (err) {
      console.error('loadUsers error', err);
      this.users = [];
    }
  }

  loadCows() {
    this.cows = this.cowService.getCows();
    this.calculateDashboard();
    // update chart after cows are retrieved/processed
    this.prepareChartData();
  }

  calculateDashboard() {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    const currentMonth = todayStr.substring(0, 7); // YYYY-MM
    const lastMonthDate = new Date(today);
    lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
    const lastMonth = lastMonthDate.toISOString().substring(0, 7);

    this.totalDailyLiters = 0;
    this.totalMonthlyLiters = 0;
    this.cowMonthlyLiters = [];
    let yesterdayTotal = 0;
    let lastMonthTotal = 0;

    this.cows.forEach(cow => {
      const history = cow.productionHistory || [];
      let daily = 0;
      let monthly = 0;
      let yesterdayLiters = 0;
      let lastMonthLiters = 0;

      history.forEach(record => {
        if (record.date === todayStr) {
          daily += record.liters;
        }
        if (record.date === yesterdayStr) {
          yesterdayLiters += record.liters;
        }
        if (record.date.startsWith(currentMonth)) {
          monthly += record.liters;
        }
        if (record.date.startsWith(lastMonth)) {
          lastMonthLiters += record.liters;
        }
      });

      this.totalDailyLiters += daily;
      yesterdayTotal += yesterdayLiters;
      this.totalMonthlyLiters += monthly;
      lastMonthTotal += lastMonthLiters;
      this.cowMonthlyLiters.push({ cowName: cow.cowName, liters: monthly });
      if (monthly > this.maxLiters) this.maxLiters = monthly;
    });

    // Calculate changes
    this.dailyChange = yesterdayTotal > 0 ? ((this.totalDailyLiters - yesterdayTotal) / yesterdayTotal) * 100 : 0;
    this.monthlyChange = lastMonthTotal > 0 ? ((this.totalMonthlyLiters - lastMonthTotal) / lastMonthTotal) * 100 : 0;
  }

  prepareChartData() {
    const monthlyData: { [key: string]: number } = {};
    this.cows.forEach(cow => {
      const history = cow.productionHistory || [];
      history.forEach(record => {
        const month = record.date.substring(0, 7); // YYYY-MM
        monthlyData[month] = (monthlyData[month] || 0) + record.liters;
      });
    });
    // Always display last 6 months for context (even with zeros)
    const labels = this.getLastNMonths(6);
    const data = labels.map(label => monthlyData[label] || 0);
    this.chartData = {
      labels,
      datasets: [{
        data,
        label: 'Producción Mensual (L)',
        borderColor: '#2f8f34',
        backgroundColor: 'rgba(47,143,52,0.12)',
        fill: true,
        tension: 0.1
      }]
    };
    this.chartHasData = data.some((v: any) => (v || 0) > 0);
    // If the chart component is available, ask it to update
    setTimeout(() => {
      try { (this.chartRef as any)?.update?.(); } catch (err) { /* ignore */ }
    }, 0);

    // Prepare daily chart data for last 7 days
    const dailyData: { [key: string]: number } = {};
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      dailyData[dateStr] = 0;
    }
    this.cows.forEach(cow => {
      const history = cow.productionHistory || [];
      history.forEach(record => {
        if (dailyData.hasOwnProperty(record.date)) {
          dailyData[record.date] += record.liters;
        }
      });
    });
    const dailyLabels = Object.keys(dailyData).sort();
    const dailyValues = dailyLabels.map(label => dailyData[label]);
    this.chartDataDaily = {
      labels: dailyLabels,
      datasets: [{
        data: dailyValues,
        label: 'Producción Diaria (L)',
        backgroundColor: 'rgba(75, 192, 192, 0.6)',
        borderColor: 'rgba(75, 192, 192, 1)',
        borderWidth: 1
      }]
    };
  }

  onChartClick(event: any) {
    try {
      const active = event?.active || event?.elements || [];
      if (active.length > 0) {
        // ng2-charts provides elements array; each element has index and datasetIndex
        const element = active[0];
        const datasetIndex = element.datasetIndex ?? element._datasetIndex;
        const index = element.index ?? element._index;
        const label = this.chartData.labels ? this.chartData.labels[index] : '';
        const value = (this.chartData.datasets && this.chartData.datasets[datasetIndex]) ? this.chartData.datasets[datasetIndex].data[index] : undefined;
        this.chartMessage = `Mes: ${label} — Producción: ${value} L`;
      }
    } catch (err) {
      console.error('chart click handler error', err);
    }
  }

  getLastNMonths(n: number): string[] {
    const months: string[] = [];
    const d = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
      const label = m.toISOString().substring(0, 7); // YYYY-MM
      months.push(label);
    }
    return months;
  }

  getSelectedCowLiters(): number {
    if (this.selectedCowForLiters) {
      const cow = this.cowMonthlyLiters.find(c => c.cowName === this.selectedCowForLiters);
      return cow ? cow.liters : 0;
    }
    return 0;
  }

  saveLiters() {
    if (this.selectedCowId && this.liters > 0) {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const record = { date: today, liters: this.liters };
      const cow = this.cows.find(c => c.id === this.selectedCowId);
      const history = cow?.productionHistory || [];
      // Check if already exists for today, update or add
      const existingIndex = history.findIndex(r => r.date === today);
      if (existingIndex >= 0) {
        history[existingIndex] = record;
      } else {
        history.push(record);
      }
      this.cowService.updateCow(this.selectedCowId, { productionHistory: history });
      this.message = 'Litros diarios guardados correctamente';
      this.selectedCowId = '';
      this.liters = 0;
      this.loadCows(); // Reload to reflect changes
      this.prepareChartData();
    } else {
      this.message = 'Seleccione una vaca e ingrese litros válidos';
    }
  }

  async registerStudent() {
    if (!this.username || !this.password) {
      this.message = 'Usuario y contraseña son obligatorios';
      return;
    }
    this.busy = true;
    this.message = '';
    try {
      const ok = await this.auth.register(this.username, this.password, this.email || undefined);
      if (ok) {
        this.message = 'Estudiante registrado correctamente';
        // limpiar campos
        this.username = '';
        this.email = '';
        this.password = '';
        await this.loadUsers();
      } else {
        this.message = 'El usuario o correo ya existe';
      }
    } catch (err) {
      console.error('registerStudent error', err);
      this.message = 'Error al registrar estudiante';
    } finally {
      this.busy = false;
    }
  }

  startEdit(u: UserRecord) {
    this.editingUser = true;
    this.originalEditingUsername = u.username;
    this.editUsername = u.username;
    this.editEmail = u.email || '';
    this.editPassword = u.password;
  }

  async saveEdit() {
    console.log('saveEdit called');
    if (!this.editUsername || !this.editPassword) {
      this.message = 'Usuario y contraseña son obligatorios';
      console.log('missing username or password');
      return;
    }
    this.busy = true;
    try {
      const ok = await this.auth.updateUser(this.originalEditingUsername, {
        username: this.editUsername,
        email: this.editEmail || undefined,
        password: this.editPassword
      });
      if (ok) {
        this.message = 'Usuario actualizado';
        this.cancelEdit();
        await this.loadUsers();
      } else {
        this.message = 'No se pudo actualizar (usuario no encontrado o conflicto)';
      }
    } catch (err) {
      console.error('saveEdit error', err);
      this.message = 'Error al actualizar usuario';
    } finally {
      this.busy = false;
    }
  }

  cancelEdit() {
    this.editingUser = false;
    this.originalEditingUsername = '';
    this.editUsername = '';
    this.editEmail = '';
    this.editPassword = '';
    this.message = '';
  }

  async deleteUser(username: string) {
    if (!confirm(`Eliminar usuario ${username}?`)) return;
    try {
      const ok = await this.auth.deleteUser(username);
      if (ok) {
        this.message = 'Usuario eliminado';
        await this.loadUsers();
      } else {
        this.message = 'No se encontró el usuario';
      }
    } catch (err) {
      console.error('deleteUser error', err);
      this.message = 'Error al eliminar usuario';
    }
  }

}
