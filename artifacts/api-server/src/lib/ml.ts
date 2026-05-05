import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_PATH = path.resolve(__dirname, "ml_categorizer.py");

function runPython(payload: object): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", [SCRIPT_PATH], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));

    proc.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ML process exited with code ${code}: ${stderr}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        reject(new Error(`Failed to parse ML output: ${stdout}`));
      }
    });

    proc.stdin.write(JSON.stringify(payload));
    proc.stdin.end();
  });
}

export interface CategorizeResult {
  category_id: number;
  category_name: string;
  confidence: number;
}

export interface AnomalyResult {
  anomaly_ids: number[];
}

export async function categorizeExpense(
  description: string,
  amount?: number
): Promise<CategorizeResult> {
  const result = (await runPython({
    action: "categorize",
    description,
    amount,
  })) as CategorizeResult;
  return result;
}

export async function detectAnomalies(
  expenses: Array<{ id: number; amount: number | string; category_id: number }>
): Promise<number[]> {
  const result = (await runPython({
    action: "anomalies",
    expenses,
  })) as AnomalyResult;
  return result.anomaly_ids;
}
