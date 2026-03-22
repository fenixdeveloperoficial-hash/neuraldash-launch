'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Palette, Sparkles, Type, Zap, ChevronDown, RotateCcw } from 'lucide-react';
import type { Widget, WidgetStyle } from '@neuraldash/types';

// ─── Extended style interface ─────────────────────────────────────────────────
interface ExtendedStyle extends WidgetStyle {
  gradient?:          boolean;
  gradientFrom?:      string;
  gradientTo?:        string;
  gradientDir?:       'to-r' | 'to-br' | 'to-b' | 'to-bl';
  animation?:         'none' | 'pulse' | 'float' | 'glow' | 'shimmer';
  titleFont?:         'display' | 'mono' | 'sans';
  titleWeight?:       '400' | '500' | '600' | '700' | '800';
  glowColor?:         string;
  glowIntensity?:     number;
  backdropBlur?:      boolean;
  innerPadding?:      number;
  headerVisible?:     boolean;
  chartColorScheme?:  'default' | 'warm' | 'cool' | 'mono' | 'neon' | 'pastel';
}

const ANIMATION_OPTIONS = [
  { value: 'none',    label: 'None',    preview: '—'   },
  { value: 'pulse',   label: 'Pulse',   preview: '◉'   },
  { value: 'float',   label: 'Float',   preview: '↕'   },
  { value: 'glow',    label: 'Glow',    preview: '✦'   },
  { value: 'shimmer', label: 'Shimmer', preview: '◈'   },
] as const;

const GRADIENT_DIRS = [
  { value: 'to-r',  label: '→' },
  { value: 'to-br', label: '↘' },
  { value: 'to-b',  label: '↓' },
  { value: 'to-bl', label: '↙' },
] as const;

const COLOR_SCHEMES = [
  { value: 'default', label: 'Brand',   colors: ['#7B3FF2','#00E5FF','#FF2E88'] },
  { value: 'warm',    label: 'Warm',    colors: ['#FF6B35','#F7931E','#FFD700'] },
  { value: 'cool',    label: 'Cool',    colors: ['#0EA5E9','#38BDF8','#7DD3FC'] },
  { value: 'mono',    label: 'Mono',    colors: ['#E2E8F0','#94A3B8','#475569'] },
  { value: 'neon',    label: 'Neon',    colors: ['#39FF14','#FF00FF','#00FFFF'] },
  { value: 'pastel',  label: 'Pastel',  colors: ['#FDA4AF','#86EFAC','#93C5FD'] },
] as const;

const SHADOW_PRESETS = [
  { value: 'none', label: 'None',   css: 'none' },
  { value: 'sm',   label: 'Soft',   css: '0 2px 12px rgba(0,0,0,0.3)' },
  { value: 'md',   label: 'Medium', css: '0 4px 24px rgba(0,0,0,0.4)' },
  { value: 'lg',   label: 'Deep',   css: '0 8px 48px rgba(0,0,0,0.6)' },
] as const;

interface WidgetStylePanelProps {
  widget:   Widget;
  onUpdate: (patch: Partial<Widget>) => void;
}

export function WidgetStylePanel({ widget, onUpdate }: WidgetStylePanelProps) {
  const [openSection, setOpenSection] = useState<string>('background');
  const style = (widget.style ?? {}) as ExtendedStyle;

  const updateStyle = useCallback((patch: Partial<ExtendedStyle>) => {
    onUpdate({ style: { ...style, ...patch } as WidgetStyle });
  }, [style, onUpdate]);

  const resetStyles = () => {
    onUpdate({ style: {} });
  };

  return (
    <div className="space-y-1">
      {/* Reset button */}
      <div className="flex justify-end pb-1">
        <button onClick={resetStyles} className="nd-btn-ghost text-xs gap-1">
          <RotateCcw size={11} /> Reset styles
        </button>
      </div>

      {/* Background section */}
      <StyleSection
        id="background"
        label="Background"
        icon={Palette}
        open={openSection === 'background'}
        onToggle={() => setOpenSection(openSection === 'background' ? '' : 'background')}
      >
        {/* Solid vs Gradient toggle */}
        <div className="flex gap-1 mb-3">
          {[
            { id: false, label: 'Solid' },
            { id: true,  label: 'Gradient' },
          ].map(({ id, label }) => (
            <button
              key={String(id)}
              onClick={() => updateStyle({ gradient: id })}
              className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{
                background: style.gradient === id
                  ? 'var(--nd-primary)'
                  : 'var(--nd-panel-2)',
                color: style.gradient === id ? '#fff' : 'var(--nd-muted)',
                border: '1px solid var(--nd-border)',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {!style.gradient ? (
          <ColorRow
            label="Color"
            value={style.backgroundColor ?? '#0F0F1A'}
            onChange={(v) => updateStyle({ backgroundColor: v })}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <ColorRow label="From" value={style.gradientFrom ?? '#7B3FF2'} onChange={(v) => updateStyle({ gradientFrom: v })} />
              <ColorRow label="To"   value={style.gradientTo   ?? '#00E5FF'} onChange={(v) => updateStyle({ gradientTo: v })} />
            </div>
            <div className="mt-2">
              <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--nd-muted)' }}>Direction</label>
              <div className="flex gap-1">
                {GRADIENT_DIRS.map((d) => (
                  <button
                    key={d.value}
                    onClick={() => updateStyle({ gradientDir: d.value })}
                    className="flex-1 py-1.5 rounded text-sm font-bold transition-all"
                    style={{
                      background: style.gradientDir === d.value ? 'var(--nd-primary)' : 'var(--nd-panel-2)',
                      color:      style.gradientDir === d.value ? '#fff' : 'var(--nd-text)',
                      border: '1px solid var(--nd-border)',
                    }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Backdrop blur */}
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>
            Backdrop blur (glass)
          </span>
          <Toggle
            checked={style.backdropBlur ?? false}
            onChange={(v) => updateStyle({ backdropBlur: v })}
          />
        </div>
      </StyleSection>

      {/* Border & Shadow */}
      <StyleSection
        id="border"
        label="Border & Shadow"
        icon={Sparkles}
        open={openSection === 'border'}
        onToggle={() => setOpenSection(openSection === 'border' ? '' : 'border')}
      >
        <ColorRow
          label="Border color"
          value={style.borderColor ?? '#1E1E35'}
          onChange={(v) => updateStyle({ borderColor: v })}
        />

        <div className="mt-3">
          <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--nd-muted)' }}>
            Border width
          </label>
          <SliderRow
            min={0} max={4} step={1}
            value={style.borderWidth ?? 1}
            onChange={(v) => updateStyle({ borderWidth: v })}
            unit="px"
          />
        </div>

        <div className="mt-3">
          <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--nd-muted)' }}>
            Border radius
          </label>
          <SliderRow
            min={0} max={32} step={2}
            value={style.borderRadius ?? 10}
            onChange={(v) => updateStyle({ borderRadius: v })}
            unit="px"
          />
        </div>

        <div className="mt-3">
          <label className="text-xs font-medium mb-1.5 block" style={{ color: 'var(--nd-muted)' }}>Shadow</label>
          <div className="grid grid-cols-4 gap-1">
            {SHADOW_PRESETS.map((s) => (
              <button
                key={s.value}
                onClick={() => updateStyle({ shadow: s.value as 'none' | 'sm' | 'md' | 'lg' })}
                className="py-2 rounded-lg text-xs transition-all"
                style={{
                  background:  style.shadow === s.value ? 'var(--nd-primary-dim)' : 'var(--nd-panel-2)',
                  color:       style.shadow === s.value ? 'var(--nd-primary)' : 'var(--nd-muted)',
                  border:      `1px solid ${style.shadow === s.value ? 'var(--nd-primary)' : 'var(--nd-border)'}`,
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Glow */}
        <div className="mt-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Glow effect</span>
            <Toggle
              checked={!!(style.glowColor)}
              onChange={(v) => updateStyle({ glowColor: v ? 'var(--nd-primary)' : undefined })}
            />
          </div>
          {style.glowColor && (
            <div className="space-y-2">
              <ColorRow label="Glow color" value={style.glowColor} onChange={(v) => updateStyle({ glowColor: v })} />
              <SliderRow
                min={0} max={100}
                value={style.glowIntensity ?? 30}
                onChange={(v) => updateStyle({ glowIntensity: v })}
                unit="%"
                label="Intensity"
              />
            </div>
          )}
        </div>
      </StyleSection>

      {/* Typography */}
      <StyleSection
        id="typography"
        label="Typography"
        icon={Type}
        open={openSection === 'typography'}
        onToggle={() => setOpenSection(openSection === 'typography' ? '' : 'typography')}
      >
        <ColorRow
          label="Title color"
          value={style.titleColor ?? '#EAEAF0'}
          onChange={(v) => updateStyle({ titleColor: v })}
        />
        <div className="mt-3">
          <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--nd-muted)' }}>Title size</label>
          <SliderRow
            min={10} max={24} step={1}
            value={style.titleSize ?? 12}
            onChange={(v) => updateStyle({ titleSize: v })}
            unit="px"
          />
        </div>
        <div className="mt-3">
          <label className="text-xs font-medium mb-1.5 block" style={{ color: 'var(--nd-muted)' }}>Font family</label>
          <div className="flex gap-1">
            {(['sans', 'display', 'mono'] as const).map((f) => (
              <button
                key={f}
                onClick={() => updateStyle({ titleFont: f })}
                className="flex-1 py-1.5 rounded text-xs transition-all capitalize"
                style={{
                  background: style.titleFont === f ? 'var(--nd-primary-dim)' : 'var(--nd-panel-2)',
                  color:      style.titleFont === f ? 'var(--nd-primary)' : 'var(--nd-muted)',
                  border:     `1px solid ${style.titleFont === f ? 'var(--nd-primary)' : 'var(--nd-border)'}`,
                  fontFamily: f === 'display' ? 'var(--font-display)' : f === 'mono' ? 'var(--font-mono)' : 'var(--font-primary)',
                }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--nd-muted)' }}>Show header bar</span>
          <Toggle
            checked={style.headerVisible !== false}
            onChange={(v) => updateStyle({ headerVisible: v })}
          />
        </div>
      </StyleSection>

      {/* Animation */}
      <StyleSection
        id="animation"
        label="Animation"
        icon={Zap}
        open={openSection === 'animation'}
        onToggle={() => setOpenSection(openSection === 'animation' ? '' : 'animation')}
      >
        <div className="grid grid-cols-5 gap-1.5">
          {ANIMATION_OPTIONS.map((a) => (
            <button
              key={a.value}
              onClick={() => updateStyle({ animation: a.value })}
              className="flex flex-col items-center gap-1 p-2 rounded-lg text-xs transition-all"
              style={{
                background: style.animation === a.value ? 'var(--nd-primary-dim)' : 'var(--nd-panel-2)',
                color:      style.animation === a.value ? 'var(--nd-primary)' : 'var(--nd-muted)',
                border:     `1px solid ${style.animation === a.value ? 'var(--nd-primary)' : 'var(--nd-border)'}`,
              }}
            >
              <span className="text-base">{a.preview}</span>
              <span className="leading-tight">{a.label}</span>
            </button>
          ))}
        </div>

        {/* Opacity */}
        <div className="mt-3">
          <SliderRow
            min={20} max={100}
            value={(style.opacity ?? 1) * 100}
            onChange={(v) => updateStyle({ opacity: v / 100 })}
            unit="%"
            label="Opacity"
          />
        </div>
      </StyleSection>

      {/* Chart Colors */}
      <StyleSection
        id="chart"
        label="Chart Colors"
        icon={Palette}
        open={openSection === 'chart'}
        onToggle={() => setOpenSection(openSection === 'chart' ? '' : 'chart')}
      >
        <div className="grid grid-cols-3 gap-2">
          {COLOR_SCHEMES.map((scheme) => (
            <button
              key={scheme.value}
              onClick={() => updateStyle({ chartColorScheme: scheme.value })}
              className="flex flex-col gap-1.5 p-2.5 rounded-lg transition-all"
              style={{
                background: style.chartColorScheme === scheme.value ? 'var(--nd-primary-dim)' : 'var(--nd-panel-2)',
                border:     `1px solid ${style.chartColorScheme === scheme.value ? 'var(--nd-primary)' : 'var(--nd-border)'}`,
              }}
            >
              <div className="flex gap-1">
                {scheme.colors.map((c, i) => (
                  <div key={i} className="flex-1 h-3 rounded-sm" style={{ background: c }} />
                ))}
              </div>
              <span className="text-xs" style={{ color: style.chartColorScheme === scheme.value ? 'var(--nd-primary)' : 'var(--nd-muted)' }}>
                {scheme.label}
              </span>
            </button>
          ))}
        </div>
      </StyleSection>

      {/* Spacing */}
      <StyleSection
        id="spacing"
        label="Spacing"
        icon={Sparkles}
        open={openSection === 'spacing'}
        onToggle={() => setOpenSection(openSection === 'spacing' ? '' : 'spacing')}
      >
        <SliderRow
          min={0} max={32}
          value={style.innerPadding ?? 12}
          onChange={(v) => updateStyle({ innerPadding: v })}
          unit="px"
          label="Inner padding"
        />
        <div className="mt-3">
          <SliderRow
            min={20} max={100}
            value={(style.opacity ?? 1) * 100}
            onChange={(v) => updateStyle({ opacity: v / 100 })}
            unit="%"
            label="Widget opacity"
          />
        </div>
      </StyleSection>
    </div>
  );
}

// ─── Section component ────────────────────────────────────────────────────────
function StyleSection({
  id, label, icon: Icon, open, onToggle, children,
}: {
  id: string; label: string; icon: React.ElementType;
  open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ border: '1px solid var(--nd-border)', background: 'var(--nd-panel-2)' }}
    >
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors hover:bg-[var(--nd-panel)]"
      >
        <div className="flex items-center gap-2">
          <Icon size={13} style={{ color: 'var(--nd-primary)' }} />
          <span className="text-xs font-semibold" style={{ color: 'var(--nd-text)' }}>{label}</span>
        </div>
        <ChevronDown
          size={13}
          style={{
            color: 'var(--nd-muted)',
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.2s',
          }}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pt-1">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Color row ────────────────────────────────────────────────────────────────
function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--nd-muted)' }}>{label}</label>
      <div className="flex items-center gap-2">
        <div
          className="w-8 h-8 rounded-lg cursor-pointer border-2 flex-none transition-transform hover:scale-110"
          style={{ background: value, borderColor: 'var(--nd-border)' }}
          onClick={() => document.getElementById(`color-${label.replace(/\s/g,'')}-${value.slice(1)}`)?.click()}
        />
        <input
          id={`color-${label.replace(/\s/g,'')}-${value.slice(1)}`}
          type="color"
          value={value.startsWith('#') ? value : '#7B3FF2'}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        />
        <input
          className="nd-input flex-1 font-mono text-xs"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}

// ─── Slider row ───────────────────────────────────────────────────────────────
function SliderRow({
  label, min, max, step = 1, value, onChange, unit,
}: {
  label?: string; min: number; max: number; step?: number;
  value: number; onChange: (v: number) => void; unit: string;
}) {
  return (
    <div>
      {label && (
        <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--nd-muted)' }}>{label}</label>
      )}
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min} max={max} step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
          style={{ accentColor: 'var(--nd-primary)' }}
        />
        <span
          className="text-xs font-mono w-12 text-right flex-none"
          style={{ color: 'var(--nd-text)' }}
        >
          {Math.round(value)}{unit}
        </span>
      </div>
    </div>
  );
}

// ─── Toggle ───────────────────────────────────────────────────────────────────
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="relative w-9 h-5 rounded-full transition-colors duration-200 flex-none"
      style={{ background: checked ? 'var(--nd-primary)' : 'var(--nd-border)' }}
    >
      <span
        className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200"
        style={{ left: checked ? '20px' : '2px' }}
      />
    </button>
  );
}
