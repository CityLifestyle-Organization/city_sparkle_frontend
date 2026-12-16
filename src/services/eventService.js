import api from "../api/axios";

export const listEventsApi = async () => (await api.get("/events")).data;

export const getEventApi = async (id) => (await api.get(`/events/${id}`)).data;

export const createEventApi = async (body) => (await api.post("/events", body)).data;

export const updateEventApi = async (id, body) => (await api.put(`/events/${id}`, body)).data;

export const changeEventStatusApi = async (id, isActive) =>
  (await api.patch(`/events/${id}/status`, { isActive })).data;

export const deleteEventApi = async (id) => (await api.delete(`/events/${id}`)).data;
