export default {
    compilerOptions: {
        runes: true,
        warningFilter: (warning) => {
            return !warning.code.startsWith('a11y_')
        },
    }
}