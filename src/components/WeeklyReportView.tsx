import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import type { CalmaState } from '../types';
import {
  buildWeeklyCsv,
  buildWeeklyReport,
  formatCurrencyEur,
  formatMinutes,
} from '../utils/calmaEngine';
import { AppGlyph } from './AppGlyph';
import { AnimatedNumber, CALMA_EASE, CrystalButton, CrystalCard } from './CrystalUI';

type RangeKey = 'current' | 'previous' | 'four_weeks';

export function WeeklyReportView({ state }: { state: CalmaState }) {
  const [range, setRange] = useState<RangeKey>('current');

  const report = buildWeeklyReport(
    state.dailyStats,
    range,
    state.preferences.hourlyValueEur,
    state.preferences.defaultPenaltyEur,
  );

  const chartData = report.days.map((d) => {
    const [, m, day] = d.dateKey.split('-');
    return {
      label: `${day}/${m}`,
      uso: d.totalUsedMinutes,
      limite: d.totalLimitMinutes,
      recuperado: d.reclaimedMinutes,
    };
  });

  const handleDownloadCsv = () => {
    const csv = buildWeeklyCsv(report);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calma-informe-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F3F7FD] sm:text-3xl">
            Informe semanal de beneficios
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#9CA9BC]">
            Resumen medible del tiempo ganado, disciplina mantenida y el valor real devuelto a tu semana.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <CrystalButton variant="crystal" size="sm" onClick={handleDownloadCsv}>
            <Download className="h-3.5 w-3.5" />
            <span>Exportar CSV</span>
          </CrystalButton>
          <CrystalButton variant="crystal" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimir</span>
          </CrystalButton>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 w-fit">
        {(
          [
            { id: 'current', label: 'Esta semana' },
            { id: 'previous', label: 'Semana anterior' },
            { id: 'four_weeks', label: 'Últimas 4 semanas' },
          ] as const
        ).map((item) => {
          const active = range === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setRange(item.id)}
              className={`relative min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                active ? 'text-[#07090D]' : 'text-[#A3B0C4] hover:text-white'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="reportRangePill"
                  transition={{ duration: 0.24, ease: CALMA_EASE }}
                  className="absolute inset-0 rounded-lg bg-[#E8EEF7]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      <CrystalCard elevated className="relative overflow-hidden p-6 sm:p-8">
        <img
          src="/src/assets/images/report_glass_abstract_1797721795211.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-22 mix-blend-lighten"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07090D]/92 via-[#07090D]/76 to-[#07090D]/86"
        />

        <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs text-[#95A3B8]">
              {report.rangeLabel} · {report.goalDaysMet} de {report.days.length} días cumplidos
            </p>
            <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#F3F7FD] sm:text-5xl tabular-nums">
              {formatMinutes(report.totalReclaimedMinutes)}
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#BAC6D8]">
              Tiempo neto recuperado frente a tu consumo habitual, equivalente a{' '}
              <strong className="text-[#F3F7FD]">
                {String(report.focusSessionsEquivalent).replace('.', ',')} sesiones de enfoque
              </strong>{' '}
              o unas <strong className="text-[#F3F7FD]">{report.pagesEquivalent} páginas leídas</strong>.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-5">
            <div className="border-t border-white/[0.12] pt-3">
              <p className="text-xs text-[#8E9CB2]">Valor recuperado</p>
              <p className="mt-1 font-mono text-xl font-medium text-[#5FC49D] tabular-nums">
                {formatCurrencyEur(report.valueRecoveredEur)}
              </p>
              <p className="text-[11px] text-[#7E8C9F]">A {state.preferences.hourlyValueEur} €/hora</p>
            </div>
            <div className="border-t border-white/[0.12] pt-3">
              <p className="text-xs text-[#8E9CB2]">Firmeza ante bloqueos</p>
              <p className="mt-1 font-mono text-xl font-medium text-[#F3F7FD] tabular-nums">
                <AnimatedNumber value={report.disciplineRate} suffix="%" />
              </p>
              <p className="text-[11px] text-[#7E8C9F]">
                {report.totalBlockedAttempts} frenados · {report.totalBypassed} saltos
              </p>
            </div>
          </div>
        </div>
      </CrystalCard>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <CrystalCard className="p-5">
          <p className="text-xs text-[#8E9CB2]">Media diaria de uso</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            {report.avgDailyUsedMinutes} min
          </p>
          <p className="mt-1 text-xs text-[#94B4D4]">
            {report.previousUsedMinutes > 0
              ? `${report.deltaPercent > 0 ? '+' : ''}${report.deltaPercent}% vs periodo previo`
              : 'Serie consolidada'}
          </p>
        </CrystalCard>

        <CrystalCard className="p-5">
          <p className="text-xs text-[#8E9CB2]">Descanso protegido</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            +{report.netSleepBonusMinutes} m
          </p>
          <p className="mt-1 text-xs text-[#8E9CB2]">Estimación nocturna</p>
        </CrystalCard>

        <CrystalCard className="p-5">
          <p className="text-xs text-[#8E9CB2]">XP obtenida</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            +{report.xpEarned}
          </p>
          <p className="mt-1 text-xs text-[#8E9CB2]">En este periodo</p>
        </CrystalCard>

        <CrystalCard className="p-5">
          <p className="text-xs text-[#8E9CB2]">Coste por saltos</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#F1F5FA] tabular-nums">
            {formatCurrencyEur(report.penaltyCostEur)}
          </p>
          <p className="mt-1 text-xs text-[#8E9CB2]">Fianza registrada</p>
        </CrystalCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CrystalCard className="p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#F1F5FA]">Uso diario frente al límite</h3>
            <p className="text-xs text-[#8E9CB2]">Minutos totales registrados cada día</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#8E9CB2', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#8E9CB2', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0D121B',
                    border: '1px solid rgba(232,238,247,0.16)',
                    borderRadius: 12,
                    color: '#E8EEF7',
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Bar dataKey="uso" name="Uso (min)" fill="#E8EEF7" radius={[6, 6, 0, 0]} animationDuration={750} />
                <Bar
                  dataKey="limite"
                  name="Límite (min)"
                  fill="rgba(148,180,212,0.28)"
                  radius={[6, 6, 0, 0]}
                  animationDuration={850}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CrystalCard>

        <CrystalCard className="p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#F1F5FA]">Tiempo recuperado acumulado</h3>
            <p className="text-xs text-[#8E9CB2]">Evolución diaria respecto a tu línea base previa</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="reclaimFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5FC49D" stopOpacity={0.34} />
                    <stop offset="100%" stopColor="#5FC49D" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#8E9CB2', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#8E9CB2', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D121B',
                    border: '1px solid rgba(232,238,247,0.16)',
                    borderRadius: 12,
                    color: '#E8EEF7',
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="recuperado"
                  name="Recuperado (min)"
                  stroke="#5FC49D"
                  strokeWidth={2}
                  fill="url(#reclaimFill)"
                  animationDuration={850}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CrystalCard>
      </div>

      {state.apps.length > 0 && (
        <CrystalCard className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#F1F5FA]">Impacto por aplicación</h3>
              <p className="text-xs text-[#8E9CB2]">
                Consumo actual frente a tu línea base habitual antes de usar Calma
              </p>
            </div>
            <span className="font-mono text-xs text-[#95A3B8] tabular-nums">
              {state.apps.length} apps monitorizadas
            </span>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {state.apps.map((app, idx) => {
              const savedToday = Math.max(0, app.baselineMinutes - app.usedMinutesToday);
              const savedWeekEst = savedToday * (range === 'four_weeks' ? 28 : 7);
              const ratio = Math.min(1, app.usedMinutesToday / Math.max(1, app.baselineMinutes));
              return (
                <div
                  key={app.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <AppGlyph iconKey={app.iconKey} locked={app.isLocked} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-[#F1F5FA]">{app.name}</span>
                        <span className="shrink-0 font-mono text-xs text-[#8E9CB2] tabular-nums">
                          {app.usedMinutesToday} / {app.baselineMinutes} m base
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: ratio }}
                          transition={{ duration: 0.65, delay: idx * 0.05, ease: CALMA_EASE }}
                          style={{ transformOrigin: 'left' }}
                          className={`h-full w-full rounded-full ${
                            app.usedMinutesToday > app.dailyLimitMinutes ? 'bg-[#D4A359]' : 'bg-[#94B4D4]'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right sm:min-w-[136px]">
                    <p className="font-mono text-sm font-medium text-[#5FC49D] tabular-nums">
                      +{formatMinutes(savedWeekEst)}
                    </p>
                    <p className="text-[11px] text-[#7E8C9F]">recuperados est.</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CrystalCard>
      )}
    </div>
  );
}
