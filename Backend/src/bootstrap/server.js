export function listen(app, port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, '0.0.0.0');
    const onError = (error) => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve(server);
    };
    server.once('error', onError);
    server.once('listening', onListening);
  });
}
