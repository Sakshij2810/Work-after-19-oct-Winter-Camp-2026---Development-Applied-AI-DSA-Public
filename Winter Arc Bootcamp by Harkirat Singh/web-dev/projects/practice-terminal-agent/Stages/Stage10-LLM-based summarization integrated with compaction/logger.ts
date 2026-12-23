import chalk from "chalk";
import { inspect } from "node:util";

// ============================================================
// TERMINAL LOGGER
// ============================================================

export const logger = {
  // ----------------------------------------------------------
  // APPLICATION
  // ----------------------------------------------------------

  startup(message: string) {
    console.log(chalk.bold.cyan(`\n🚀 ${message}\n`));
  },

  section(message: string) {
    console.log(
      `\n${chalk.bold.cyan("━━━")} ${chalk.bold.white(message)} ${chalk.bold.cyan("━━━")}`,
    );
  },

  divider() {
    console.log(chalk.gray("─".repeat(60)));
  },

  // ----------------------------------------------------------
  // AGENT
  // ----------------------------------------------------------

  agent(message: string) {
    console.log(chalk.bold.magenta(`\n🤖 ${message}`));
  },

  turn(agentName: string, current: number, max: number) {
    console.log(
      `\n${chalk.bold.blue(agentName)} ${chalk.gray("│")} ${chalk.cyan(`Turn ${current} of ${max}`)}`,
    );
  },

  info(agentName: string, message: string) {
    console.log(
      `${chalk.blue(agentName)} ${chalk.gray("│")} ${chalk.white(message)}`,
    );
  },

  // ----------------------------------------------------------
  // STATUS
  // ----------------------------------------------------------

  success(message: string) {
    console.log(chalk.green(`✅ ${message}`));
  },

  warning(message: string) {
    console.log(chalk.yellow(`⚠️  ${message}`));
  },

  error(message: string, error?: unknown) {
    console.error(chalk.red.bold(`❌ ${message}`));

    if (error !== undefined) {
      console.error(
        chalk.red(
          inspect(error, {
            colors: chalk.level > 0,
            depth: 4,
          }),
        ),
      );
    }
  },

  // ----------------------------------------------------------
  // TOOLS
  // ----------------------------------------------------------

  tool(name: string, args?: unknown) {
    console.log(`${chalk.bold.cyan("🔧 Tool:")} ${chalk.white(name)}`);

    if (args !== undefined) {
      console.log(
        chalk.gray(
          inspect(args, {
            colors: chalk.level > 0,
            depth: 4,
          }),
        ),
      );
    }
  },

  command(command: string) {
    console.log(`${chalk.gray("$")} ${chalk.green(command)}`);
  },

  // ----------------------------------------------------------
  // TOKEN ACCOUNTING
  // ----------------------------------------------------------

  tokens(message: string, data?: unknown) {
    console.log(chalk.bold.magenta(`🧮 ${message}`));

    if (data !== undefined) {
      console.log(
        inspect(data, {
          colors: chalk.level > 0,
          depth: 4,
        }),
      );
    }
  },

  // ----------------------------------------------------------
  // CONTEXT COMPACTION
  // ----------------------------------------------------------

  compaction(message: string) {
    console.log(chalk.bold.yellow(`\n🧠 ${message}`));
  },

  // ----------------------------------------------------------
  // RESULTS
  // ----------------------------------------------------------

  result(message: string) {
    console.log(chalk.bold.green(`\n🏁 ${message}`));
  },

  output(message: string) {
    console.log(chalk.white(message));
  },

  duration(seconds: number) {
    console.log(
      `${chalk.gray("⏱️  Time taken:")} ${chalk.bold.cyan(`${seconds.toFixed(3)} seconds`)}`,
    );
  },

  // ----------------------------------------------------------
  // DEBUGGING
  // ----------------------------------------------------------

  debug(label: string, data: unknown) {
    console.log(
      `${chalk.gray(`[DEBUG] ${label}`)}`,
      inspect(data, {
        colors: chalk.level > 0,
        depth: 5,
      }),
    );
  },
};
