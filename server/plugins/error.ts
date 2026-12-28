// server/plugins/error.ts
export default defineNitroPlugin((nitroApp) => {
    nitroApp.hooks.hook('error', (error, { event }) => {
        if (!event) {
            return;
        }

        if ('statusCode' in error && typeof error.statusCode === 'number' && error.statusCode && error.statusCode < 500) {
            return;
        }

        console.error({ error, message: 'uncaught' });

        // sendError(
        //     event,
        //     createError({
        //         statusCode: 500,
        //         statusMessage: 'Internal Server Error',
        //         message: error.message,
        //     }),
        // );
    });
});
