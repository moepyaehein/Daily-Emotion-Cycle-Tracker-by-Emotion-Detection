import { DailyStats, InsightData, EmotionLogEntry, PersonStat } from "../lib/types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const fetchDailyStats = async (date?: string, personId?: number): Promise<DailyStats> => {
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    if (personId !== undefined) params.set("person_id", String(personId));
    const query = params.toString() ? `?${params.toString()}` : "";
    const res = await fetch(`${API_URL}/stats/daily${query}`);
    if (!res.ok) throw new Error("Failed to fetch daily stats");
    return res.json();
};

export const fetchInsights = async (date?: string, personId?: number): Promise<InsightData> => {
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    if (personId !== undefined) params.set("person_id", String(personId));
    const query = params.toString() ? `?${params.toString()}` : "";
    const res = await fetch(`${API_URL}/stats/insights${query}`);
    if (!res.ok) throw new Error("Failed to fetch insights");
    return res.json();
};

export const fetchLogs = async (date?: string, personId?: number): Promise<{ count: number; logs: EmotionLogEntry[] }> => {
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    if (personId !== undefined) params.set("person_id", String(personId));
    const query = params.toString() ? `?${params.toString()}` : "";
    const res = await fetch(`${API_URL}/logs${query}`);
    if (!res.ok) throw new Error("Failed to fetch logs");
    return res.json();
};

export const fetchPersons = async (date?: string): Promise<PersonStat[]> => {
    const query = date ? `?date=${date}` : "";
    const res = await fetch(`${API_URL}/stats/persons${query}`);
    if (!res.ok) throw new Error("Failed to fetch persons");
    const data = await res.json();
    return data.persons || [];
};
