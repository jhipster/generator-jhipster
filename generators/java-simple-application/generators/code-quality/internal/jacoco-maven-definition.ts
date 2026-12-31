/**
 * Copyright 2013-2027 the original author or authors from the JHipster project.
 *
 * This file is part of the JHipster project, see https://www.jhipster.tech/
 * for more information.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import type { MavenDefinition } from '../../maven/types.ts';

/**
 * Checks that the unit and the integration tests cover together the whole code, without the classes MapStruct and Hibernate generate:
 * their coverage is merged, as the check reads a single file. The packaging without the tests has no coverage to check.
 */
const fullCoverageExecutions = `
                    <execution>
                        <id>merge-coverage</id>
                        <phase>post-integration-test</phase>
                        <goals>
                            <goal>merge</goal>
                        </goals>
                        <configuration>
                            <skip>\${skipTests}</skip>
                            <fileSets>
                                <fileSet>
                                    <directory>\${project.build.directory}</directory>
                                    <includes>
                                        <include>jacoco.exec</include>
                                        <include>jacoco-it.exec</include>
                                    </includes>
                                </fileSet>
                            </fileSets>
                            <destFile>\${project.build.directory}/jacoco-merged.exec</destFile>
                        </configuration>
                    </execution>
                    <execution>
                        <id>check-coverage</id>
                        <phase>verify</phase>
                        <goals>
                            <goal>check</goal>
                        </goals>
                        <configuration>
                            <skip>\${skipTests}</skip>
                            <dataFile>\${project.build.directory}/jacoco-merged.exec</dataFile>
                            <excludes>
                                <exclude>**/*MapperImpl.class</exclude>
                                <exclude>**/*_.class</exclude>
                            </excludes>
                            <rules>
                                <rule>
                                    <limits>
                                        <limit>
                                            <counter>LINE</counter>
                                            <minimum>1.0</minimum>
                                        </limit>
                                        <limit>
                                            <counter>BRANCH</counter>
                                            <minimum>1.0</minimum>
                                        </limit>
                                    </limits>
                                </rule>
                            </rules>
                        </configuration>
                    </execution>`;

/** Replaces the coverage of an earlier build, which would cover for the tests removed since. */
const currentBuildOnly = `
                        <configuration>
                            <append>false</append>
                        </configuration>`;

/** The coverage of the unit and of the integration tests, a report of each one, and with `fullCoverage` the check of both together. */
export const jacocoMavenDefinition = ({
  javaDependencies,
  fullCoverage,
}: {
  javaDependencies: Record<string, string>;
  fullCoverage: boolean;
}): MavenDefinition => ({
  properties: [{ property: 'jacoco-maven-plugin.version', value: javaDependencies['jacoco-maven-plugin'] }],
  plugins: [{ groupId: 'org.jacoco', artifactId: 'jacoco-maven-plugin' }],
  pluginManagement: [
    {
      groupId: 'org.jacoco',
      artifactId: 'jacoco-maven-plugin',
      // eslint-disable-next-line no-template-curly-in-string
      version: '${jacoco-maven-plugin.version}',
      additionalContent: `
                <executions>
                    <execution>
                        <id>pre-unit-tests</id>
                        <goals>
                            <goal>prepare-agent</goal>
                        </goals>${fullCoverage ? currentBuildOnly : ''}
                    </execution>
                    <execution>
                        <!-- Ensures that the code coverage report for unit tests is created after unit tests have been run -->
                        <id>post-unit-test</id>
                        <phase>test</phase>
                        <goals>
                            <goal>report</goal>
                        </goals>
                    </execution>
                    <execution>
                        <id>pre-integration-tests</id>
                        <goals>
                            <goal>prepare-agent-integration</goal>
                        </goals>${fullCoverage ? currentBuildOnly : ''}
                    </execution>
                    <execution>
                        <!-- Ensures that the code coverage report for integration tests is created after integration tests have been run -->
                        <id>post-integration-tests</id>
                        <phase>post-integration-test</phase>
                        <goals>
                            <goal>report-integration</goal>
                        </goals>
                    </execution>${fullCoverage ? fullCoverageExecutions : ''}
                </executions>
`,
    },
  ],
});
