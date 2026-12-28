const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export function FormatDate(date: Date) {
    return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}
