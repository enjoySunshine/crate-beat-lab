function createContext() {
  const syncStack = [];
  const pending = [];
  const ctx = {
    scope: (value, cb) => {
      let result;
      syncStack.push(value);
      try {
        result = cb();
      } finally {
        syncStack.pop();
      }
      if (result && typeof result.then === "function") {
        const entry = { value };
        pending.push(entry);
        const remove = () => {
          const index = pending.indexOf(entry);
          if (index > -1) {
            pending.splice(index, 1);
          }
        };
        return result.then(
          (resolved) => {
            remove();
            return resolved;
          },
          (error) => {
            remove();
            throw error;
          }
        );
      }
      return result;
    },
    get value() {
      if (syncStack.length) {
        return syncStack[syncStack.length - 1];
      }
      if (pending.length) {
        return pending[pending.length - 1].value;
      }
      return void 0;
    }
  };
  return ctx;
}
function useContext(context) {
  return context.value;
}
export {
  createContext,
  useContext
};
