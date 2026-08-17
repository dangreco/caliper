{
  description = "Caliper: open-source 3D printing calibration tools";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

    pre-commit-hooks = {
      url = "github:cachix/pre-commit-hooks.nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    {
      self,
      nixpkgs,
      pre-commit-hooks,
    }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      forAllSystems = nixpkgs.lib.genAttrs systems;

      # The GPL text must stay byte-identical to the canonical license, so
      # the fixing hooks leave both copies alone.
      licenseFiles = [ "^LICENSE$" "^public/LICENSE\\.txt$" ];

      # Hygiene hooks use nix-managed tools only, so they also work under
      # `nix flake check` on machines without node on PATH (CI, reviewers).
      hygieneHooks = {
        trim-trailing-whitespace = {
          enable = true;
          excludes = licenseFiles;
        };
        end-of-file-fixer = {
          enable = true;
          excludes = licenseFiles;
        };
        check-merge-conflicts.enable = true;
        mixed-line-endings.enable = true;
        check-json.enable = true;
        check-yaml.enable = true;
        check-case-conflicts.enable = true;
        detect-private-key.enable = true;
        check-added-large-files.enable = true;
      };

      # Checks that need the project's node_modules run as system hooks in
      # the dev shell only, where npm is on PATH and the shellHook below has
      # installed dependencies. They fire when staged files match `files`.
      devHooks = hygieneHooks // {
        typecheck = {
          enable = true;
          name = "typecheck";
          description = "tsc --noEmit";
          entry = "npm run typecheck";
          language = "system";
          files = "\\.(ts|tsx)$";
          pass_filenames = false;
        };
        tests = {
          enable = true;
          name = "tests";
          description = "vitest suite";
          entry = "npm test";
          language = "system";
          files = "\\.(ts|tsx)$";
          pass_filenames = false;
        };
      };
    in
    {
      checks = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
        in
        {
          pre-commit-check = pre-commit-hooks.lib.${system}.run {
            src = ./.;
            hooks = hygieneHooks;
          };
        }
      );

      devShells = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          hooks = pre-commit-hooks.lib.${system}.run {
            src = ./.;
            hooks = devHooks;
          };
        in
        {
          default = pkgs.mkShell {
            packages = [ pkgs.nodejs_22 ];

            shellHook = ''
              ${hooks.shellHook}
              # Install dependencies on first entry, or after the lockfile
              # changes. npm ci is a clean, reproducible install.
              if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
                npm ci
              fi
            '';
          };
        }
      );
    };
}
