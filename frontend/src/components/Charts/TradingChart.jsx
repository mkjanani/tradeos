import React, { useEffect, useRef } from 'react';
import { createChart, CandlestickSeries, HistogramSeries, LineSeries } from 'lightweight-charts';

export default function TradingChart({ chartData, symbol, isIntraday = false }) {
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartContainerRef.current || !chartData?.length) return;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 400,
      layout: {
        background: { color: '#0A0A0F' },
        textColor: '#94A3B8',
      },
      grid: {
        vertLines: { color: '#1E1E35' },
        horzLines: { color: '#1E1E35' },
      },
      crosshair: {
        vertLine: { color: '#475569', labelBackgroundColor: '#1E1E35' },
        horzLine: { color: '#475569', labelBackgroundColor: '#1E1E35' },
      },
      rightPriceScale: { borderColor: '#1E1E35' },
      timeScale: {
        borderColor: '#1E1E35',
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: isIntraday
          ? (time) => {
              const date = new Date(time * 1000);
              return date.toLocaleTimeString('en-IN', {
                hour: '2-digit', minute: '2-digit'
              });
            }
          : undefined,
      },
      localization: {
        timeFormatter: isIntraday
          ? (time) => {
              const date = new Date(time * 1000);
              return date.toLocaleString('en-IN', {
                month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit'
              });
            }
          : undefined,
      },
    });

    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#00D4AA',
      downColor: '#FF4B6E',
      borderUpColor: '#00D4AA',
      borderDownColor: '#FF4B6E',
      wickUpColor: '#00D4AA',
      wickDownColor: '#FF4B6E',
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    const sma20Series = chart.addSeries(LineSeries, {
      color: '#FFB347',
      lineWidth: 1,
      lineStyle: 2,
      title: 'SMA 20',
    });

    // Only add SMA50 for daily charts
    const sma50Series = !isIntraday ? chart.addSeries(LineSeries, {
      color: '#4FC3F7',
      lineWidth: 1,
      lineStyle: 2,
      title: 'SMA 50',
    }) : null;

    // Filter out any null/invalid data points
    const validData = chartData.filter(d =>
      d.date && d.open && d.high && d.low && d.close
    );

    candleSeries.setData(validData.map(d => ({
      time: d.date,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
    })));

    volumeSeries.setData(validData.map(d => ({
      time: d.date,
      value: d.volume || 0,
      color: d.close >= d.open ? 'rgba(0,212,170,0.4)' : 'rgba(255,75,110,0.4)',
    })));

    sma20Series.setData(
      validData.filter(d => d.sma20).map(d => ({ time: d.date, value: d.sma20 }))
    );

    if (sma50Series) {
      sma50Series.setData(
        validData.filter(d => d.sma50).map(d => ({ time: d.date, value: d.sma50 }))
      );
    }

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [chartData, symbol, isIntraday]);

  return (
    <div style={{ background: '#0A0A0F', borderRadius: '8px', padding: '16px' }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', marginBottom: '12px'
      }}>
        <div style={{ color: 'white', fontSize: '14px', fontWeight: '600' }}>
          {symbol} — {isIntraday ? '15 Min Chart' : 'Daily Chart'}
        </div>
        <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
          <span style={{ color: '#FFB347' }}>── SMA 20</span>
          {!isIntraday && <span style={{ color: '#4FC3F7' }}>── SMA 50</span>}
          <span style={{ color: '#00D4AA' }}>▲ Bullish</span>
          <span style={{ color: '#FF4B6E' }}>▼ Bearish</span>
        </div>
      </div>
      <div ref={chartContainerRef} style={{ width: '100%' }} />
    </div>
  );
}