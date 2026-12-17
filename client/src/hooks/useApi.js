import { useEffect, useReducer, useRef } from 'react';

function apiReducer(state, action) {
  switch (action.type) {
    case 'start':
      return { ...state, loading: true, error: null };
    case 'success':
      return { data: action.payload, loading: false, error: null };
    case 'failure':
      return { ...state, loading: false, error: action.payload };
    default:
      return state;
  }
}

// Runs an API call whenever `deps` change. Aborts the previous call so a slow
// old response cannot overwrite a newer one (e.g. while typing a search).
export default function useApi(fetcher, deps) {
  const [state, dispatch] = useReducer(apiReducer, {
    data: null,
    loading: true,
    error: null,
  });
  const controllerRef = useRef();

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    dispatch({ type: 'start' });
    fetcher(controller.signal)
      .then((data) => {
        if (controllerRef.current === controller) {
          dispatch({ type: 'success', payload: data });
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError' && controllerRef.current === controller) {
          dispatch({ type: 'failure', payload: error });
        }
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
