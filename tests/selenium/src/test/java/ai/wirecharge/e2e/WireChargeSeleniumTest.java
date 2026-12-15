package ai.wirecharge.e2e;

import org.junit.jupiter.api.*;
import org.openqa.selenium.*;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class WireChargeSeleniumTest {

    private static WebDriver driver;
    private static WebDriverWait wait;
    private static final String BASE_URL = System.getProperty("wirecharge.url", "http://localhost:5173");

    @BeforeAll
    static void setup() {
        ChromeOptions options = new ChromeOptions();
        options.addArguments("--headless=new", "--window-size=1440,900");
        driver = new ChromeDriver(options);
        wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    @AfterAll
    static void teardown() {
        if (driver != null) driver.quit();
    }

    @Test
    @Order(1)
    void landingPageDisplaysHeroAndPrimaryButtons() {
        driver.get(BASE_URL);
        WebElement heading = wait.until(ExpectedConditions.visibilityOfElementLocated(By.tagName("h1")));
        assertTrue(heading.getText().contains("Powering the Future of"));
        assertTrue(driver.getPageSource().contains("Explore Platform"));
        assertTrue(driver.getPageSource().contains("Register Your EV"));
    }

    @Test
    @Order(2)
    void demoLoginAndNavigateFleetAndCharging() {
        driver.get(BASE_URL);
        wait.until(ExpectedConditions.elementToBeClickable(By.xpath("//button[contains(.,'Log In')]"))).click();
        wait.until(ExpectedConditions.elementToBeClickable(By.xpath("//button[contains(.,'Demo EV Driver')]"))).click();

        wait.until(ExpectedConditions.visibilityOfElementLocated(By.xpath("//*[contains(.,'Live Charging & Energy Dashboard')]")));

        // Navigate to EV Fleet
        driver.findElement(By.xpath("//button[contains(.,'EV Fleet')]")).click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.xpath("//*[contains(.,'Universal EV Fleet')]")));

        // Navigate to Charging Studio
        driver.findElement(By.xpath("//button[contains(.,'Charging')]")).click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.xpath("//*[contains(.,'Intelligent Charging Control Studio')]")));
    }

    @Test
    @Order(3)
    void adminCanAccessAdminPanel() {
        driver.get(BASE_URL);
        wait.until(ExpectedConditions.elementToBeClickable(By.xpath("//button[contains(.,'Sign Out')]"))).click();
        wait.until(ExpectedConditions.elementToBeClickable(By.xpath("//button[contains(.,'Log In')]"))).click();
        wait.until(ExpectedConditions.elementToBeClickable(By.xpath("//button[contains(.,'Demo Admin')]"))).click();

        wait.until(ExpectedConditions.elementToBeClickable(By.xpath("//button[contains(.,'Admin Panel')]"))).click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.xpath("//*[contains(.,'Admin Infrastructure & Fleet Control Center')]")));
    }
}
