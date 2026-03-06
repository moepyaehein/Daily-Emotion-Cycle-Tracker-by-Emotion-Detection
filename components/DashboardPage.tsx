import React, { useEffect, useState, useMemo } from 'react';
import { ArrowLeft, Calendar, Activity, Clock, Target, TrendingUp, TrendingDown, Minus, Users } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, CartesianGrid } from 'recharts';
import { fetchDailyStats, fetchInsights, fetchPersons } from '../services/api';
import { DailyStats, InsightData, EmotionType, PersonStat } from '../lib/types';
import { EMOTION_COLORS, EMOTION_EMOJIS, EMOTIONS } from '../lib/constants';

interface DashboardPageProps {
    onBack: () => void;
}

const DashboardPage: React.FC<DashboardPageProps> = ({ onBack }) => {
    // Initialize date using local time instead of UTC to avoid timezone offset issues
    const [date, setDate] = useState<string>(() => {
        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        return (new Date(now.getTime() - offset)).toISOString().split('T')[0];
    });
    const [stats, setStats] = useState<DailyStats | null>(null);
    const [insights, setInsights] = useState<InsightData | null>(null);
    const [personOptions, setPersonOptions] = useState<PersonStat[]>([]);
    const [selectedPerson, setSelectedPerson] = useState<string>('all');
    const [loading, setLoading] = useState(true);

    const loadData = async () => {
        try {
            const personId = selectedPerson === 'all' ? undefined : Number(selectedPerson);
            const [statsData, insightsData, personsData] = await Promise.all([
                fetchDailyStats(date, personId),
                fetchInsights(date, personId),
                fetchPersons(date),
            ]);
            setStats(statsData);
            setInsights(insightsData);
            setPersonOptions(personsData);
            if (selectedPerson !== 'all' && !personsData.some((p) => String(p.person_id) === selectedPerson)) {
                setSelectedPerson('all');
            }
        } catch (e) {
            console.error("Failed to load dashboard data", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setLoading(true);
        loadData();
    }, [date, selectedPerson]);

    // Poll for new data every 10 seconds to keep dashboard live
    useEffect(() => {
        const interval = setInterval(() => {
            loadData();
        }, 10000);
        return () => clearInterval(interval);
    }, [date, selectedPerson]);

    const pieData = useMemo(() => {
        if (!stats || !stats.emotion_percentages) return [];
        return Object.entries(stats.emotion_percentages)
            .filter(([_, val]) => (val as number) > 0)
            .map(([name, value]) => ({ name, value: value as number }))
            .sort((a, b) => b.value - a.value);
    }, [stats]);

    const timelineData = useMemo(() => {
        if (!stats) return [];
        return stats.hourly_breakdown.map(h => {
            const point: any = { time: h.hour };
            EMOTIONS.forEach(emo => {
                point[emo] = h.avg_probs[emo] || 0;
            });
            return point;
        });
    }, [stats]);

    const TrendIcon = insights?.trend === 'more_positive' ? TrendingUp :
        insights?.trend === 'less_positive' ? TrendingDown : Minus;

    const trendColor = insights?.trend === 'more_positive' ? 'text-green-400 bg-green-400/10' :
        insights?.trend === 'less_positive' ? 'text-red-400 bg-red-400/10' : 'text-slate-400 bg-slate-400/10';

    const hourlyChartHeight = Math.max(220, timelineData.length * 56);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full w-full bg-slate-950 font-sans">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyan-500"></div>
            </div>
        );
    }

    return (
        <div className="h-full w-full bg-slate-950 text-slate-200 overflow-y-auto font-sans p-4 md:p-8">
            <div className="max-w-6xl mx-auto space-y-6">

                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={onBack}
                            className="p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-white"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-cyan-400 animate-in fade-in slide-in-from-left duration-500">
                                Emotional Analytics
                            </h1>
                            <p className="text-sm text-slate-400">Review your daily emotional well-being patterns</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 animate-in fade-in slide-in-from-right duration-500 delay-100">
                        <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-lg p-1">
                            <Calendar className="w-4 h-4 text-slate-400 ml-2" />
                            <input
                                type="date"
                                value={date}
                                max={new Date().toISOString().split('T')[0]}
                                onChange={(e) => setDate(e.target.value)}
                                className="bg-transparent border-none outline-none text-sm text-slate-200 px-2 py-1 focus:ring-0 cursor-pointer"
                            />
                        </div>
                        <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-lg p-1">
                            <Users className="w-4 h-4 text-slate-400 ml-2" />
                            <select
                                value={selectedPerson}
                                onChange={(e) => setSelectedPerson(e.target.value)}
                                className="bg-slate-900 border-none outline-none text-sm text-slate-100 px-2 py-1 focus:ring-0 cursor-pointer rounded-md"
                            >
                                <option value="all" className="bg-slate-900 text-slate-100">All Faces</option>
                                {personOptions.map((person) => (
                                    <option
                                        key={person.person_id}
                                        value={String(person.person_id)}
                                        className="bg-slate-900 text-slate-100"
                                    >
                                        {`Face #${person.person_id} (${person.snapshots})`}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {(!stats || stats.total_snapshots === 0) ? (
                    <div className="mt-20 text-center py-20 px-6 border-2 border-dashed border-slate-800 rounded-2xl bg-slate-900/50 animate-in fade-in zoom-in duration-500 delay-200">
                        <Activity className="w-16 h-16 text-slate-600 mx-auto mb-4 opacity-50" />
                        <h3 className="text-xl font-medium text-slate-300">No data for this day</h3>
                        <p className="text-slate-500 mt-2 max-w-sm mx-auto">Start a session with auto-logging enabled to begin capturing your emotional journey.</p>
                        <button
                            onClick={onBack}
                            className="mt-6 px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg shadow-lg shadow-blue-900/20 transition-all font-medium"
                        >
                            Return to Live View
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">

                        {/* Stat Cards Row */}
                        <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

                            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-colors shadow-sm">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-sm font-medium text-slate-400">Dominant Emotion</span>
                                    <Target className="w-4 h-4 text-cyan-500" />
                                </div>
                                <div className="flex items-baseline space-x-2">
                                    <span className="text-3xl font-bold capitalize" style={{ color: stats.dominant_emotion ? EMOTION_COLORS[stats.dominant_emotion] : 'white' }}>
                                        {stats.dominant_emotion || '-'}
                                    </span>
                                    <span className="text-2xl">{stats.dominant_emotion ? EMOTION_EMOJIS[stats.dominant_emotion] : ''}</span>
                                </div>
                            </div>

                            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-colors shadow-sm">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-sm font-medium text-slate-400">Happiest Time</span>
                                    <Clock className="w-4 h-4 text-yellow-500" />
                                </div>
                                <div className="text-3xl font-bold text-slate-200">
                                    {stats.happiest_time || '--:--'}
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Based on highest avg positivity</p>
                            </div>

                            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-colors shadow-sm">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-sm font-medium text-slate-400">Daily Trend</span>
                                    <TrendIcon className={`w-4 h-4 ${trendColor.split(' ')[0]}`} />
                                </div>
                                <div className="text-xl font-bold text-slate-200 capitalize">
                                    {insights?.trend.replace('_', ' ')}
                                </div>
                            </div>

                            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-colors shadow-sm">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-sm font-medium text-slate-400">Total Snapshots</span>
                                    <Activity className="w-4 h-4 text-blue-500" />
                                </div>
                                <div className="text-3xl font-bold text-slate-200">{stats.total_snapshots}</div>
                                <p className="text-xs text-slate-500 mt-1">Logged today</p>
                            </div>

                        </div>

                        {/* Pie Chart */}
                        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col h-[350px]">
                            <h3 className="text-sm font-semibold text-slate-300 mb-4">Emotion Distribution</h3>
                            <div className="flex-1 min-h-0 relative">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={pieData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={90}
                                            paddingAngle={5}
                                            dataKey="value"
                                            stroke="none"
                                            animationDuration={1000}
                                        >
                                            {pieData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={EMOTION_COLORS[entry.name as EmotionType] || '#ccc'} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            formatter={(value: number) => [`${value}%`]}
                                            contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                                            itemStyle={{ textTransform: 'capitalize' }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                                {/* Custom Legend */}
                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none">
                                    <span className="text-2xl font-bold text-slate-200">{pieData[0]?.value}%</span>
                                    <span className="text-[10px] text-slate-500 uppercase tracking-widest">{pieData[0]?.name}</span>
                                </div>
                            </div>
                        </div>

                        {/* Insights & Tips Panel */}
                        <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
                            {/* Summary Banner */}
                            <div className={`p-6 border-b border-transparent ${trendColor}`}>
                                <h3 className="font-semibold mb-1 flex items-center">
                                    <TrendIcon className="w-5 h-5 mr-2 opacity-80" />
                                    Daily Synthesis
                                </h3>
                                <p className="text-sm leading-relaxed opacity-90">{insights?.summary}</p>
                            </div>

                            {/* Tips List */}
                            <div className="p-6 flex-1">
                                <h3 className="text-sm font-semibold text-slate-300 mb-4">Habit Insights & Suggestions</h3>
                                {insights?.tips && insights.tips.length > 0 ? (
                                    <ul className="space-y-4">
                                        {insights.tips.map((tip, i) => (
                                            <li key={i} className="flex items-start bg-slate-800/50 rounded-lg p-4 border border-slate-700/50">
                                                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold mr-3 mt-0.5">
                                                    {i + 1}
                                                </div>
                                                <p className="text-sm text-slate-300 leading-relaxed">{tip}</p>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-sm text-slate-500 italic">Not enough data to generate targeted insights yet.</p>
                                )}
                            </div>
                        </div>

                        {/* Timeline Chart */}
                        <div className="md:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-6">
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-200">Hourly Emotion Heatmap</h3>
                                    <p className="text-xs text-slate-500 mt-1">Each bar shows full 100% emotion mix per hour</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {EMOTIONS.map((emotion) => (
                                        <span
                                            key={emotion}
                                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-800/70 border border-slate-700/70 text-[11px] text-slate-300 capitalize"
                                        >
                                            <span
                                                className="h-2.5 w-2.5 rounded-full"
                                                style={{ backgroundColor: EMOTION_COLORS[emotion] }}
                                            />
                                            {emotion}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                                <ResponsiveContainer width="100%" height={hourlyChartHeight}>
                                    <BarChart
                                        data={timelineData}
                                        layout="vertical"
                                        barCategoryGap={timelineData.length === 1 ? '35%' : '18%'}
                                        margin={{ top: 8, right: 24, left: 12, bottom: 8 }}
                                    >
                                        <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" horizontal={false} />
                                        <XAxis
                                            type="number"
                                            domain={[0, 1]}
                                            tickFormatter={(value) => `${Math.round(value * 100)}%`}
                                            stroke="#64748b"
                                            fontSize={11}
                                            tickLine={false}
                                            axisLine={false}
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="time"
                                            stroke="#94a3b8"
                                            fontSize={12}
                                            tickLine={false}
                                            axisLine={false}
                                            width={44}
                                        />
                                        <Tooltip
                                            cursor={{ fill: 'rgba(30,41,59,0.35)' }}
                                            contentStyle={{
                                                backgroundColor: '#0b1220',
                                                border: '1px solid #334155',
                                                borderRadius: '10px',
                                                fontSize: '12px',
                                                padding: '10px 12px'
                                            }}
                                            itemStyle={{ padding: 0, textTransform: 'capitalize' }}
                                            formatter={(val: number) => `${(val * 100).toFixed(0)}%`}
                                        />
                                        {EMOTIONS.map((emotion, idx) => (
                                            <Bar
                                                key={emotion}
                                                dataKey={emotion}
                                                stackId="a"
                                                fill={EMOTION_COLORS[emotion]}
                                                radius={
                                                    idx === 0 ? [6, 0, 0, 6] :
                                                        idx === EMOTIONS.length - 1 ? [0, 6, 6, 0] : [0, 0, 0, 0]
                                                }
                                                animationDuration={700}
                                            />
                                        ))}
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                    </div>
                )}
            </div>
        </div>
    );
};

export default DashboardPage;
