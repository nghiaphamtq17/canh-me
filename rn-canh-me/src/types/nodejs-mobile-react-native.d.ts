declare module 'nodejs-mobile-react-native' {
  type Subscription = {
    remove: () => void;
  };

  const nodejs: {
    start: (scriptName: string) => void;
    channel: {
      send: (message: string) => void;
      addListener: (
        eventName: 'message',
        listener: (message: string) => void,
      ) => Subscription;
    };
  };

  export default nodejs;
}
