const pending = new Map<string, Promise<unknown>>();

export function runInEmployeeQueue<Value>(
  employeeId: string,
  work: () => Promise<Value>,
): Promise<Value> {
  const previous = pending.get(employeeId) ?? Promise.resolve();
  const current = previous.then(work, work);
  const settled = current.then(
    () => undefined,
    () => undefined,
  );
  pending.set(employeeId, settled);
  void settled.then(() => {
    if (pending.get(employeeId) === settled) {
      pending.delete(employeeId);
    }
  });
  return current;
}
