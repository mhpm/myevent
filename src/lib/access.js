// La clave de acceso se guarda en este navegador después de escribirla bien una vez.
const KEY = 'clave-acceso'

export const getAccessKey = () => localStorage.getItem(KEY)
export const setAccessKey = (value) => localStorage.setItem(KEY, value)
export const clearAccessKey = () => localStorage.removeItem(KEY)
